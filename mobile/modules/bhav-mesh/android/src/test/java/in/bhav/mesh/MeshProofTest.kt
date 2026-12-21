package com.bhav.mesh

import org.junit.Test
import org.junit.Assert.*

class MeshProofTest {
    @Test fun proofRequiresSharedPhraseAndChannel() {
        val phrase = "village-test-group"
        val token = ByteArray(32) { it.toByte() }
        val proof = MeshProof.proof(phrase, token, "B123")
        assertTrue(MeshProof.matches(proof, MeshProof.proof(phrase, token, "B123")))
        assertFalse(MeshProof.matches(proof, MeshProof.proof("different-group", token, "B123")))
        assertFalse(MeshProof.matches(proof, MeshProof.proof(phrase, token, "B456")))
        assertFalse(MeshProof.matches(proof, MeshProof.proof(phrase, ByteArray(32), "B123")))
        assertFalse(MeshProof.validPhrase("123456"))
    }
}
