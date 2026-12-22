package com.enterprise.platform.security;

import com.enterprise.platform.config.JwtProperties;
import com.enterprise.platform.user.UserType;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Arrays;
import java.util.Date;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class JwtTokenProvider {

    private final JwtProperties jwtProperties;
    private final Environment environment;
    private SecretKey secretKey;

    @PostConstruct
    void init() {
        String secret = jwtProperties.getSecret();
        boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        if (isProd && (secret == null || secret.isBlank() || secret.startsWith("dev-only"))) {
            throw new IllegalStateException("JWT_SECRET (app.jwt.secret) must be explicitly configured with a secure secret in production");
        }
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.secretKey = Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateAccessToken(UUID userId, String email, UserType userType, UUID activeCompanyId) {
        Instant now = Instant.now();
        Instant expiry = now.plusMillis(jwtProperties.getAccessTokenExpirationMs());

        var builder = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(userId.toString())
                .claim("email", email)
                .claim("userType", userType.name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry));

        if (activeCompanyId != null) {
            builder.claim("companyId", activeCompanyId.toString());
        }

        return builder.signWith(secretKey).compact();
    }

    public Claims parseAndValidate(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isValid(String token) {
        try {
            parseAndValidate(token);
            return true;
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    public UUID getUserId(Claims claims) {
        return UUID.fromString(claims.getSubject());
    }

    public UUID getCompanyId(Claims claims) {
        String companyId = claims.get("companyId", String.class);
        return companyId != null ? UUID.fromString(companyId) : null;
    }
}
