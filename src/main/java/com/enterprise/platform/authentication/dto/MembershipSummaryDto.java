package com.enterprise.platform.authentication.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Set;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MembershipSummaryDto {
    private UUID companyId;
    private String companyName;
    private String companySlug;
    private boolean defaultCompany;
    private Set<String> roles;
}
