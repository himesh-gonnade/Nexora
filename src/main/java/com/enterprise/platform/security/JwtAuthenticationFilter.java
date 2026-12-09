package com.enterprise.platform.security;

import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.tenant.TenantContext;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtTokenProvider jwtTokenProvider;
    private final CustomUserDetailsService userDetailsService;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        try {
            String token = extractBearerToken(request);
            if (StringUtils.hasText(token) && jwtTokenProvider.isValid(token)) {
                Claims claims = jwtTokenProvider.parseAndValidate(token);
                UUID userId = jwtTokenProvider.getUserId(claims);
                UUID companyId = jwtTokenProvider.getCompanyId(claims);

                UserPrincipal principal = userDetailsService.loadPrincipalById(userId, companyId);

                if (principal.getActiveCompanyId() != null) {
                    TenantContext.setCompanyId(principal.getActiveCompanyId());
                }

                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
                authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(authentication);
            }
            filterChain.doFilter(request, response);
        } catch (ApiException ex) {
            SecurityContextHolder.clearContext();
            TenantContext.clear();
            log.debug("Authentication/tenant validation failed: {}", ex.getMessage());
            response.setStatus(ex.getErrorCode().getStatus().value());
            response.setContentType("application/json");
            response.getWriter().write(String.format(
                    "{\"success\":false,\"message\":\"%s\",\"errorCode\":\"%s\"}",
                    escapeJson(ex.getMessage()),
                    ex.getErrorCode().getCode()
            ));
        } finally {
            TenantContext.clear();
        }
    }

    private String extractBearerToken(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (StringUtils.hasText(header) && header.startsWith(BEARER_PREFIX)) {
            return header.substring(BEARER_PREFIX.length()).trim();
        }
        return null;
    }

    private String escapeJson(String value) {
        return value == null ? "" : value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
