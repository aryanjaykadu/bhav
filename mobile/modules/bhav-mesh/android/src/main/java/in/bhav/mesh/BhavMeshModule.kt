package com.bhav.mesh

import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.*
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

/**
 * Foreground Nearby Connections mesh. Native callbacks and JavaScript commands
 * are serialized on the main thread. Only authenticated sessions receive bytes
 * from a board; no endpoint name contains personal information.
 */
class BhavMeshModule : Module() {
    private val handler = Handler(Looper.getMainLooper())
    private val serviceId = "in.bhav.app.village.mesh.v1"
    private var active: Session? = null

    private class Peer(val name: String, val proof: ByteArray, val expected: ByteArray) {
        var verified = false
        var windowStart = 0L
        var received = 0
        val earlyPackets = mutableListOf<ByteArray>()
    }

    private inner class Session(val phrase: String, var packets: List<String>) {
        val context = requireNotNull(appContext.reactContext)
        val client = Nearby.getConnectionsClient(context)
        val name = "B" + UUID.randomUUID().toString().replace("-", "").take(16)
        val pending = mutableSetOf<String>()
        val peers = mutableMapOf<String, Peer>()
        val rejected = mutableMapOf<String, Long>()

        fun current() = active === this
        fun emit(status: String) {
            if (current()) sendEvent("onMeshStatus", mapOf(
                "status" to status, "peers" to peers.values.count { it.verified }
            ))
        }
        fun fail(status: String) {
            if (!current()) return
            emit(status)
            shutdown()
        }
        fun timeout(id: String) {
            handler.postDelayed({
                if (current() && (pending.contains(id) || peers[id]?.verified == false)) {
                    disconnect(id)
                }
            }, 15000)
        }
        fun disconnect(id: String) {
            pending.remove(id)
            peers.remove(id)
            rejected[id] = SystemClock.elapsedRealtime()
            if (rejected.size > 64) rejected.clear()
            client.disconnectFromEndpoint(id)
            emit("running")
        }
        fun canConnect(id: String): Boolean =
            !pending.contains(id) && !peers.containsKey(id) &&
                pending.size + peers.size < 4 &&
                SystemClock.elapsedRealtime() - (rejected[id] ?: -60000L) > 30000

        fun start() {
            client.startAdvertising(name, serviceId, lifecycle,
                AdvertisingOptions.Builder().setStrategy(Strategy.P2P_CLUSTER).setLowPower(true).setDisruptiveUpgrade(false).build())
                .addOnSuccessListener {
                    if (!current()) return@addOnSuccessListener
                    client.startDiscovery(serviceId, discovery,
                        DiscoveryOptions.Builder().setStrategy(Strategy.P2P_CLUSTER).setLowPower(true).build())
                        .addOnSuccessListener { emit("running") }
                        .addOnFailureListener { fail("discovery_failed") }
                }
                .addOnFailureListener { fail("advertising_failed") }
        }

        private val discovery = object : EndpointDiscoveryCallback() {
            override fun onEndpointFound(id: String, info: DiscoveredEndpointInfo) {
                if (!current() || !info.endpointName.matches(Regex("B[0-9a-f]{16}"))) return
                // One side initiates, whichever random session name sorts first.
                if (name >= info.endpointName || !canConnect(id)) return
                pending.add(id)
                client.requestConnection(name, id, lifecycle,
                    ConnectionOptions.Builder().setLowPower(true).setDisruptiveUpgrade(false).build())
                    .addOnFailureListener { if (current()) disconnect(id) }
                timeout(id)
            }
            override fun onEndpointLost(id: String) {
                if (current() && !peers.containsKey(id)) pending.remove(id)
            }
        }

        private val lifecycle = object : ConnectionLifecycleCallback() {
            override fun onConnectionInitiated(id: String, info: ConnectionInfo) {
                if (!current()) return
                if (!info.endpointName.matches(Regex("B[0-9a-f]{16}")) ||
                    (!pending.contains(id) && !canConnect(id))) {
                    client.rejectConnection(id)
                    return
                }
                pending.remove(id)
                val token = info.rawAuthenticationToken
                if (token == null || token.size < 16) {
                    client.rejectConnection(id)
                    return
                }
                peers[id] = Peer(info.endpointName,
                    MeshProof.proof(phrase, token, name),
                    MeshProof.proof(phrase, token, info.endpointName))
                client.acceptConnection(id, receiver)
                    .addOnFailureListener { if (current()) disconnect(id) }
                timeout(id)
            }

            override fun onConnectionResult(id: String, result: ConnectionResolution) {
                if (!current()) return
                if (!result.status.isSuccess || peers[id] == null) {
                    disconnect(id)
                    return
                }
                val peer = peers[id] ?: return
                // The session proof is the first payload. No marketplace data
                // is transmitted until we have checked the other endpoint.
                client.sendPayload(id, Payload.fromBytes(byteArrayOf(1) + peer.proof))
                    .addOnFailureListener { if (current()) disconnect(id) }
            }

            override fun onDisconnected(id: String) {
                if (!current()) return
                pending.remove(id)
                peers.remove(id)
                rejected[id] = SystemClock.elapsedRealtime()
                if (rejected.size > 64) rejected.clear()
                emit("running")
            }
        }

        private val receiver = object : PayloadCallback() {
            override fun onPayloadReceived(id: String, payload: Payload) {
                if (!current()) return
                val peer = peers[id] ?: return
                val bytes = payload.asBytes() ?: run { disconnect(id); return }
                if (bytes.isEmpty() || bytes.size > 24001) { disconnect(id); return }
                when (bytes[0].toInt()) {
                    1 -> {
                        if (peer.verified || bytes.size != 33 ||
                            !MeshProof.matches(peer.expected, bytes.copyOfRange(1, bytes.size))) {
                            disconnect(id)
                            return
                        }
                        peer.verified = true
                        emit("running")
                        sendBoard(id)
                        val early = peer.earlyPackets.toList()
                        peer.earlyPackets.clear()
                        early.forEach { if (peers[id] === peer) deliver(id, peer, it) }
                    }
                    2 -> {
                        if (!peer.verified) {
                            // Byte payloads may arrive before the proof. Bound the buffer;
                            // never expose a packet to JS until the proof is verified.
                            if (peer.earlyPackets.size >= 5) { disconnect(id); return }
                            peer.earlyPackets.add(bytes)
                        } else deliver(id, peer, bytes)
                    }
                    else -> disconnect(id)
                }
            }

            override fun onPayloadTransferUpdate(id: String, update: PayloadTransferUpdate) {
                if (current() && update.status == PayloadTransferUpdate.Status.FAILURE) disconnect(id)
            }
        }

        private fun deliver(id: String, peer: Peer, bytes: ByteArray) {
            val now = SystemClock.elapsedRealtime()
            if (now - peer.windowStart > 60000L) { peer.windowStart = now; peer.received = 0 }
            if (++peer.received > 40) { disconnect(id); return }
            val packet = bytes.copyOfRange(1, bytes.size).toString(Charsets.UTF_8)
            if (!packet.startsWith("BHAV-MESH/1\n")) { disconnect(id); return }
            sendEvent("onMeshPacket", mapOf("packet" to packet))
        }
        private fun sendBoard(id: String) {
            if (!current() || peers[id]?.verified != true) return
            packets.forEach { packet ->
                val bytes = packet.toByteArray(Charsets.UTF_8)
                client.sendPayload(id, Payload.fromBytes(byteArrayOf(2) + bytes))
                    .addOnFailureListener { if (current()) disconnect(id) }
            }
        }
        fun update(next: List<String>) {
            if (packets == next) return
            packets = next
            peers.keys.toList().forEach(::sendBoard)
        }

        fun shutdown() {
            if (!current()) return
            active = null
            client.stopDiscovery()
            client.stopAdvertising()
            client.stopAllEndpoints()
            pending.clear()
            peers.clear()
        }
    }

    private fun validate(packets: List<String>) {
        require(packets.size <= 5)
        require(packets.all { it.startsWith("BHAV-MESH/1\n") &&
            it.toByteArray(Charsets.UTF_8).size <= 24000 })
    }

    override fun definition() = ModuleDefinition {
        Name("BhavMesh")
        Events("onMeshStatus", "onMeshPacket")
        AsyncFunction("start") { phrase: String, packets: List<String> ->
            require(MeshProof.validPhrase(phrase))
            validate(packets)
            val context = requireNotNull(appContext.reactContext)
            require(GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context) == ConnectionResult.SUCCESS) {
                "Google Play services unavailable"
            }
            active?.shutdown()
            val session = Session(phrase, packets)
            active = session
            session.start()
        }.runOnQueue(Queues.MAIN)
        AsyncFunction("update") { packets: List<String> ->
            validate(packets)
            active?.update(packets)
        }.runOnQueue(Queues.MAIN)
        AsyncFunction("stop") {
            active?.shutdown()
        }.runOnQueue(Queues.MAIN)
        OnActivityEntersBackground {
            handler.post {
                active?.emit("stopped")
                active?.shutdown()
            }
        }
        OnDestroy {
            handler.post { active?.shutdown() }
        }
    }
}
