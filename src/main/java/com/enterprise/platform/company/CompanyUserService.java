package com.enterprise.platform.company;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.dto.CompanyAdminDtos.*;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.onboarding.ConfigurableOnboardingService;
import com.enterprise.platform.onboarding.OnboardingRecord;
import com.enterprise.platform.onboarding.OnboardingRecordRepository;
import com.enterprise.platform.role.Role;
import com.enterprise.platform.role.RoleRepository;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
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
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CompanyUserService {

    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final OnboardingRecordRepository onboardingRecordRepository;
    private final ConfigurableOnboardingService configurableOnboardingService;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<CompanyUserResponse> listCompanyUsers() {
        UUID companyId = TenantContext.requireCompanyId();
        return membershipRepository.findAllByCompanyId(companyId).stream()
                .map(this::toUserResponse)
                .toList();
    }

    @Transactional
    public CompanyUserResponse inviteUser(InviteCompanyUserRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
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
            throw ApiException.conflict("Email belongs to a non-company user");
        }

        if (membershipRepository.findByUserIdAndCompanyIdWithRoles(user.getId(), companyId).isPresent()) {
            throw ApiException.conflict("User is already a member of this company");
        }

        Department department = resolveDepartment(companyId, request.getDepartmentId());
        Set<Role> roles = resolveCompanyRoles(companyId, request.getRoleIds());

        CompanyMembership membership = CompanyMembership.builder()
                .user(user)
                .company(company)
                .department(department)
                .status(MembershipStatus.ACTIVE)
                .defaultCompany(true)
                .joinedAt(Instant.now())
                .roles(roles)
                .build();

        CompanyMembership saved = membershipRepository.save(membership);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "COMPANY_USER_INVITED",
                "COMPANY_MEMBERSHIP",
                saved.getId().toString(),
                "Invited user " + user.getEmail(),
                null
        );

        return toUserResponse(saved);
    }

    @Transactional
    public CompanyUserResponse updateCompanyUser(UUID membershipId, UpdateCompanyUserRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership membership = membershipRepository.findByIdAndCompanyId(membershipId, companyId)
                .orElseThrow(() -> ApiException.notFound("Company user membership not found"));

        if (request.getDepartmentId() != null) {
            Department dept = resolveDepartment(companyId, request.getDepartmentId());
            membership.setDepartment(dept);
            for (OnboardingRecord rec : onboardingRecordRepository.findAllByOwnerUserIdOrderByCreatedAtDesc(membership.getUser().getId())) {
                if (rec.getCompany().getId().equals(companyId)) {
                    rec.setDepartment(dept);
                    onboardingRecordRepository.save(rec);
                    configurableOnboardingService.evaluateStageProgression(rec);
                }
            }
        }
        if (request.getRoleIds() != null) {
            membership.setRoles(resolveCompanyRoles(companyId, request.getRoleIds()));
        }
        if (request.getDesignation() != null && !request.getDesignation().isBlank()) {
            membership.setDesignation(request.getDesignation().trim());
        }
        if (request.getEmploymentType() != null && !request.getEmploymentType().isBlank()) {
            membership.setEmploymentType(request.getEmploymentType().trim());
        }
        if (request.getWorkLocation() != null) {
            membership.setWorkLocation(request.getWorkLocation().trim());
        }
        if (request.getReportingManagerId() != null) {
            if (request.getReportingManagerId().equals(membership.getUser().getId())) {
                throw ApiException.badRequest("An employee cannot be their own reporting manager");
            }
            CompanyMembership mgrMembership = membershipRepository
                    .findByUserIdAndCompanyIdWithRoles(request.getReportingManagerId(), companyId)
                    .orElseThrow(() -> ApiException.badRequest("Reporting manager does not belong to this company"));
            membership.setReportingManager(mgrMembership.getUser());
            for (OnboardingRecord rec : onboardingRecordRepository.findAllByOwnerUserIdOrderByCreatedAtDesc(membership.getUser().getId())) {
                if (rec.getCompany().getId().equals(companyId)) {
                    rec.setReportingManager(mgrMembership.getUser());
                    onboardingRecordRepository.save(rec);
                    configurableOnboardingService.evaluateStageProgression(rec);
                }
            }
        }

        CompanyMembership saved = membershipRepository.save(membership);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "COMPANY_USER_UPDATED",
                "COMPANY_MEMBERSHIP",
                saved.getId().toString(),
                "Updated roles/department for " + saved.getUser().getEmail(),
                null
        );

        return toUserResponse(saved);
    }

    @Transactional
    public CompanyUserResponse updateMembershipStatus(UUID membershipId, MembershipStatus status, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership membership = membershipRepository.findByIdAndCompanyId(membershipId, companyId)
                .orElseThrow(() -> ApiException.notFound("Company user membership not found"));

        membership.setStatus(status);
        CompanyMembership saved = membershipRepository.save(membership);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "COMPANY_USER_STATUS_UPDATED",
                "COMPANY_MEMBERSHIP",
                saved.getId().toString(),
                "Updated membership status to " + status.name(),
                null
        );

        return toUserResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<DepartmentResponse> listDepartments() {
        UUID companyId = TenantContext.requireCompanyId();
        return departmentRepository.findAllByCompanyId(companyId).stream()
                .map(this::toDepartmentResponse)
                .toList();
    }

    @Transactional
    public DepartmentResponse createDepartment(DepartmentRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));

        Department dept = Department.builder()
                .company(company)
                .name(request.getName().trim())
                .code(request.getCode().trim().toUpperCase(Locale.ROOT))
                .description(request.getDescription())
                .active(request.isActive())
                .build();

        Department saved = departmentRepository.save(dept);
        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "DEPARTMENT_CREATED",
                "DEPARTMENT",
                saved.getId().toString(),
                "Created department " + saved.getName(),
                null
        );
        return toDepartmentResponse(saved);
    }

    @Transactional
    public DepartmentResponse updateDepartment(UUID departmentId, DepartmentRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Department dept = departmentRepository.findByIdAndCompanyId(departmentId, companyId)
                .orElseThrow(() -> ApiException.notFound("Department not found"));

        dept.setName(request.getName().trim());
        dept.setCode(request.getCode().trim().toUpperCase(Locale.ROOT));
        dept.setDescription(request.getDescription());
        dept.setActive(request.isActive());

        Department saved = departmentRepository.save(dept);
        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "DEPARTMENT_UPDATED",
                "DEPARTMENT",
                saved.getId().toString(),
                "Updated department " + saved.getName(),
                null
        );
        return toDepartmentResponse(saved);
    }

    private Department resolveDepartment(UUID companyId, UUID departmentId) {
        if (departmentId == null) return null;
        return departmentRepository.findByIdAndCompanyId(departmentId, companyId)
                .orElseThrow(() -> ApiException.badRequest("Department does not belong to your company"));
    }

    private Set<Role> resolveCompanyRoles(UUID companyId, List<UUID> roleIds) {
        if (roleIds == null || roleIds.isEmpty()) {
            Role defaultHr = roleRepository.findByCodeAndCompanyId("HR_MANAGER", companyId)
                    .orElseThrow(() -> ApiException.badRequest("No role specified and default HR_MANAGER role not found"));
            return new HashSet<>(List.of(defaultHr));
        }

        Set<Role> resolved = new HashSet<>();
        for (UUID roleId : roleIds) {
            Role role = roleRepository.findById(roleId)
                    .orElseThrow(() -> ApiException.badRequest("Role not found: " + roleId));
            if (role.getCompany() == null || !role.getCompany().getId().equals(companyId)) {
                throw ApiException.tenantDenied("Cannot assign a role from outside your company");
            }
            resolved.add(role);
        }
        return resolved;
    }

    private CompanyUserResponse toUserResponse(CompanyMembership m) {
        return CompanyUserResponse.builder()
                .membershipId(m.getId())
                .userId(m.getUser().getId())
                .email(m.getUser().getEmail())
                .fullName(m.getUser().getFullName())
                .phone(m.getUser().getPhone())
                .status(m.getStatus())
                .departmentId(m.getDepartment() != null ? m.getDepartment().getId() : null)
                .departmentName(m.getDepartment() != null ? m.getDepartment().getName() : null)
                .roles(m.getRoles().stream().map(Role::getCode).collect(Collectors.toSet()))
                .roleIds(m.getRoles().stream().map(Role::getId).toList())
                .joinedAt(m.getJoinedAt())
                .employeeId(m.getEmployeeId())
                .designation(m.getDesignation())
                .employmentType(m.getEmploymentType())
                .workLocation(m.getWorkLocation())
                .joiningDate(m.getJoiningDate())
                .personalEmail(m.getPersonalEmail())
                .address(m.getAddress())
                .reportingManagerId(m.getReportingManager() != null ? m.getReportingManager().getId() : null)
                .reportingManagerName(m.getReportingManager() != null ? m.getReportingManager().getFullName() : null)
                .accountActivationStatus(m.getAccountActivationStatus())
                .employmentStatus(m.getEmploymentStatus())
                .sourceOfferId(m.getSourceOfferId())
                .build();
    }

    private DepartmentResponse toDepartmentResponse(Department d) {
        return DepartmentResponse.builder()
                .id(d.getId())
                .name(d.getName())
                .code(d.getCode())
                .description(d.getDescription())
                .active(d.isActive())
                .createdAt(d.getCreatedAt())
                .build();
    }
}
