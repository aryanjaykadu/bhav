package com.bhav.mesh

import java.security.MessageDigest
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/** Prove possession of the same village passphrase on this encrypted channel.
 * Binding the proof to the raw channel token and sender name prevents replay
 * and reflection across two connections. */
object MeshProof {
    private const val DOMAIN = "bhav-mesh-v1"
    fun validPhrase(phrase: String): Boolean =
        phrase.length in 12..80 && phrase.isNotBlank()

    fun proof(phrase: String, token: ByteArray, sender: String): ByteArray {
        require(validPhrase(phrase))
        require(token.size >= 16)
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(phrase.toByteArray(Charsets.UTF_8), "HmacSHA256"))
        mac.update(DOMAIN.toByteArray(Charsets.UTF_8))
        mac.update(0.toByte())
        mac.update(token)
        mac.update(0.toByte())
        return mac.doFinal(sender.toByteArray(Charsets.UTF_8))
    }

    fun matches(expected: ByteArray, actual: ByteArray): Boolean =
        MessageDigest.isEqual(expected, actual)
}
