package com.enterprise.platform.company;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.dto.CompanyDtos.*;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.modulemanagement.CompanyModule;
import com.enterprise.platform.modulemanagement.CompanyModuleRepository;
import com.enterprise.platform.modulemanagement.Module;
import com.enterprise.platform.modulemanagement.ModuleRepository;
import com.enterprise.platform.role.Role;
import com.enterprise.platform.role.RoleRepository;
import com.enterprise.platform.role.RoleScope;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CompanyService {

    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final RoleRepository roleRepository;
    private final ModuleRepository moduleRepository;
    private final CompanyModuleRepository companyModuleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    @Transactional
    public CompanyResponse createCompany(CreateCompanyRequest request, UserPrincipal actor) {
        String slug = generateUniqueSlug(request.getSlug() != null && !request.getSlug().isBlank()
                ? request.getSlug()
                : request.getName());

        Company company = Company.builder()
                .name(request.getName().trim())
                .slug(slug)
                .domain(request.getDomain() != null ? request.getDomain().trim() : null)
                .industry(request.getIndustry() != null ? request.getIndustry().trim() : null)
                .size(request.getSize() != null ? request.getSize().trim() : null)
                .status(CompanyStatus.ACTIVE)
                .build();

        Company saved = companyRepository.save(company);

        // Clone all default company role templates for this tenant
        for (String roleCode : List.of(
                "COMPANY_ADMIN", "HR_MANAGER", "RECRUITER", "MANAGER",
                "TEAM_LEAD", "EMPLOYEE", "FINANCE_MANAGER", "IT_ADMIN"
        )) {
            roleRepository.findByCodeAndCompanyIsNull(roleCode)
                    .ifPresent(ignored -> cloneSystemRoleTemplate(saved, roleCode));
        }

        // Assign default-active modules
        User actorUser = actor != null ? userRepository.findById(actor.getId()).orElse(null) : null;
        for (Module module : moduleRepository.findAll()) {
            if (module.isActiveByDefault()) {
                companyModuleRepository.save(CompanyModule.builder()
                        .company(saved)
                        .module(module)
                        .enabled(true)
                        .assignedBy(actorUser)
                        .assignedAt(Instant.now())
                        .build());
            }
        }

        auditService.log(
                saved.getId(),
                actor != null ? actor.getId() : null,
                actor != null ? actor.getEmail() : "system",
                "COMPANY_CREATED",
                "COMPANY",
                saved.getId().toString(),
                "Created company " + saved.getName(),
                null
        );

        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<CompanyResponse> listAllCompanies() {
        return companyRepository.findAll().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public CompanyResponse getCompanyById(UUID companyId) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        return toResponse(company);
    }

    @Transactional
    public CompanyResponse updateCompanyStatus(UUID companyId, CompanyStatus status, UserPrincipal actor) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        company.setStatus(status);
        Company saved = companyRepository.save(company);

        auditService.log(
                saved.getId(),
                actor.getId(),
                actor.getEmail(),
                "COMPANY_STATUS_UPDATED",
                "COMPANY",
                saved.getId().toString(),
                "Updated company status to " + status.name(),
                null
        );

        return toResponse(saved);
    }

    @Transactional
    public CompanyResponse updateOwnCompanyProfile(UUID companyId, UpdateCompanyProfileRequest request, UserPrincipal actor) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        company.setName(request.getName().trim());
        company.setDomain(request.getDomain() != null ? request.getDomain().trim() : null);
        company.setIndustry(request.getIndustry() != null ? request.getIndustry().trim() : null);
        company.setSize(request.getSize() != null ? request.getSize().trim() : null);
        Company saved = companyRepository.save(company);

        auditService.log(
                saved.getId(),
                actor.getId(),
                actor.getEmail(),
                "COMPANY_PROFILE_UPDATED",
                "COMPANY",
                saved.getId().toString(),
                "Updated company profile",
                null
        );
        return toResponse(saved);
    }

    @Transactional
    public UUID createCompanyAdmin(UUID companyId, CreateCompanyAdminRequest request, UserPrincipal actor) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));

        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);

        if (user == null) {
            user = userRepository.save(User.builder()
                    .email(email)
                    .passwordHash(passwordEncoder.encode(request.getPassword()))
                    .fullName(request.getFullName().trim())
                    .phone(request.getPhone() != null ? request.getPhone().trim() : null)
                    .userType(UserType.COMPANY_USER)
                    .status(UserStatus.ACTIVE)
                    .emailVerified(true)
                    .build());
        } else if (user.getUserType() != UserType.COMPANY_USER) {
            throw ApiException.conflict("Email belongs to a non-company user account");
        }

        if (membershipRepository.findByUserIdAndCompanyIdWithRoles(user.getId(), companyId).isPresent()) {
            throw ApiException.conflict("User already has a membership in this company");
        }

        Role adminRole = roleRepository.findByCodeAndCompanyId("COMPANY_ADMIN", companyId)
                .orElseGet(() -> cloneSystemRoleTemplate(company, "COMPANY_ADMIN"));

        CompanyMembership membership = CompanyMembership.builder()
                .user(user)
                .company(company)
                .status(MembershipStatus.ACTIVE)
                .defaultCompany(true)
                .joinedAt(Instant.now())
                .roles(new HashSet<>(List.of(adminRole)))
                .build();

        CompanyMembership savedMembership = membershipRepository.save(membership);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "COMPANY_ADMIN_CREATED",
                "COMPANY_MEMBERSHIP",
                savedMembership.getId().toString(),
                "Created/assigned Company Admin: " + user.getEmail(),
                null
        );

        return user.getId();
    }

    @Transactional(readOnly = true)
    public List<CompanyAdminResponse> listCompanyAdmins(UUID companyId) {
        if (!companyRepository.existsById(companyId)) {
            throw ApiException.notFound("Company not found");
        }
        return membershipRepository.findAllByCompanyId(companyId).stream()
                .filter(m -> m.getRoles().stream().anyMatch(r -> "COMPANY_ADMIN".equals(r.getCode())))
                .map(m -> CompanyAdminResponse.builder()
                        .membershipId(m.getId())
                        .userId(m.getUser().getId())
                        .companyId(m.getCompany().getId())
                        .companyName(m.getCompany().getName())
                        .fullName(m.getUser().getFullName())
                        .email(m.getUser().getEmail())
                        .phone(m.getUser().getPhone())
                        .status(m.getStatus())
                        .joinedAt(m.getJoinedAt())
                        .build())
                .toList();
    }

    @Transactional
    public void deleteCompanyAdmin(UUID companyId, UUID membershipId, UserPrincipal actor) {
        CompanyMembership membership = membershipRepository.findByIdAndCompanyId(membershipId, companyId)
                .orElseThrow(() -> ApiException.notFound("Company Admin membership not found"));

        boolean isAdmin = membership.getRoles().stream().anyMatch(r -> "COMPANY_ADMIN".equals(r.getCode()));
        if (!isAdmin) {
            throw ApiException.badRequest("Membership does not hold the COMPANY_ADMIN role");
        }

        String adminEmail = membership.getUser().getEmail();
        membershipRepository.delete(membership);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "COMPANY_ADMIN_REMOVED",
                "COMPANY_MEMBERSHIP",
                membershipId.toString(),
                "Removed Company Admin: " + adminEmail,
                null
        );
    }

    @Transactional(readOnly = true)
    public PlatformStatsResponse getPlatformStats() {
        List<Company> all = companyRepository.findAll();
        long active = all.stream().filter(c -> c.getStatus() == CompanyStatus.ACTIVE).count();
        long suspended = all.stream().filter(c -> c.getStatus() == CompanyStatus.SUSPENDED).count();
        return PlatformStatsResponse.builder()
                .totalCompanies(all.size())
                .activeCompanies(active)
                .suspendedCompanies(suspended)
                .totalUsers(userRepository.count())
                .build();
    }

    private Role cloneSystemRoleTemplate(Company company, String roleCode) {
        Role template = roleRepository.findByCodeAndCompanyIsNull(roleCode)
                .orElseThrow(() -> ApiException.notFound("System role template not found: " + roleCode));
        Role loadedTemplate = roleRepository.findByIdWithPermissions(template.getId()).orElse(template);

        Role companyRole = Role.builder()
                .company(company)
                .name(loadedTemplate.getName())
                .code(loadedTemplate.getCode())
                .scope(RoleScope.COMPANY)
                .system(true)
                .description(loadedTemplate.getDescription())
                .permissions(new HashSet<>(loadedTemplate.getPermissions()))
                .build();
        return roleRepository.save(companyRole);
    }

    private String generateUniqueSlug(String raw) {
        String base = raw.trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        if (base.isEmpty()) {
            base = "company";
        }
        String candidate = base;
        int suffix = 1;
        while (companyRepository.existsBySlug(candidate)) {
            candidate = base + "-" + suffix++;
        }
        return candidate;
    }

    private CompanyResponse toResponse(Company c) {
        return CompanyResponse.builder()
                .id(c.getId())
                .name(c.getName())
                .slug(c.getSlug())
                .domain(c.getDomain())
                .status(c.getStatus())
                .industry(c.getIndustry())
                .size(c.getSize())
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }
}
