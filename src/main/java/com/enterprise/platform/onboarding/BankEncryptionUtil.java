package com.enterprise.platform.onboarding;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

public final class BankEncryptionUtil {
    private static final String PREFIX = "AESGCM:";
    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_BITS = 128;
    private static final SecureRandom RANDOM = new SecureRandom();

    private BankEncryptionUtil() {}

    public static String encrypt(String plainText, String secret) {
        if (plainText == null || plainText.isBlank()) return null;
        try {
            byte[] keyBytes = deriveKey(secret);
            byte[] iv = new byte[GCM_IV_LENGTH];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(keyBytes, "AES"), new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            byte[] combined = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(encrypted, 0, combined, iv.length, encrypted.length);
            return PREFIX + Base64.getEncoder().encodeToString(combined);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to encrypt bank account number", ex);
        }
    }

    public static String decrypt(String cipherText, String secret) {
        if (cipherText == null || cipherText.isBlank()) return null;
        try {
            if (!cipherText.startsWith(PREFIX)) {
                return new String(Base64.getDecoder().decode(cipherText), StandardCharsets.UTF_8);
            }
            byte[] combined = Base64.getDecoder().decode(cipherText.substring(PREFIX.length()));
            byte[] iv = new byte[GCM_IV_LENGTH];
            byte[] encrypted = new byte[combined.length - GCM_IV_LENGTH];
            System.arraycopy(combined, 0, iv, 0, GCM_IV_LENGTH);
            System.arraycopy(combined, GCM_IV_LENGTH, encrypted, 0, encrypted.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(deriveKey(secret), "AES"), new GCMParameterSpec(GCM_TAG_BITS, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (Exception ex) {
            return null;
        }
    }

    public static String decryptWithLegacyFallback(String cipherText, String primarySecret, String legacySecret) {
        String decrypted = decrypt(cipherText, primarySecret);
        if (decrypted != null || legacySecret == null || legacySecret.isBlank()) {
            return decrypted;
        }
        return decrypt(cipherText, legacySecret);
    }

    private static byte[] deriveKey(String secret) throws Exception {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("Bank encryption key must not be blank");
        }
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        return digest.digest(secret.getBytes(StandardCharsets.UTF_8));
    }
}
