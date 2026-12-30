package com.enterprise.platform.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "app.bootstrap.super-admin")
public class SuperAdminBootstrapProperties {
    private boolean enabled = true;
    private boolean syncPassword = false;
    private String email;
    private String password;
    private String fullName = "Platform Super Admin";
}
