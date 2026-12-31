package com.enterprise.platform.onboarding;

import com.enterprise.platform.assets.dto.AssetDtos.ReturnAssetRequest;
import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetAllocation;
import com.enterprise.platform.assets.service.AssetService;
import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.CompanyUserService;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.modulemanagement.ModuleService;
import com.enterprise.platform.onboarding.dto.ConfigurableOnboardingDtos.OnboardingStageDto;
import com.enterprise.platform.onboarding.dto.OnboardingDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OnboardingOpsService {

    private static final long MAX_DOC_SIZE_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_DOC_EXTENSIONS = Set.of(".pdf", ".png", ".jpg", ".jpeg", ".doc", ".docx");

    private final OnboardingService onboardingService;
    private final OnboardingProgressCalculator onboardingProgressCalculator;
    private final OnboardingRecordRepository onboardingRecordRepository;
    private final OnboardingTaskRepository onboardingTaskRepository;
    private final OnboardingStageRepository stageRepository;
    private final OnboardingTemplateRepository templateRepository;
    private final ConfigurableOnboardingService configurableOnboardingService;
    private final EmployeeOnboardingProfileRepository employeeProfileRepository;
    private final OnboardingDocumentConfigRepository documentConfigRepository;
    private final OnboardingDocumentRepository documentRepository;
    private final DocumentVerificationRepository verificationRepository;
    private final AgreementRepository agreementRepository;
    private final AgreementSignatureRepository agreementSignatureRepository;
    private final ITProvisioningRepository itProvisioningRepository;
    private final AssetAllocationReferenceRepository assetAllocationRepository;
    private final AssetService assetService;
    private final PayrollOnboardingDetailsRepository payrollRepository;
    private final BankChangeRequestRepository bankChangeRequestRepository;
    private final BankVerificationHistoryRepository bankVerificationHistoryRepository;
    private final ModuleService moduleService;
    private final CompanyUserService companyUserService;
    private final OrientationTemplateRepository orientationTemplateRepository;
    private final OrientationSessionRepository orientationSessionRepository;
    private final TrainingAssignmentRepository trainingAssignmentRepository;
    private final OnboardingNotificationRepository notificationRepository;
    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final Environment environment;

    @Value("${app.security.bank-encryption-key:}")
    private String bankEncryptionSecret;

    @Value("${app.jwt.secret:}")
    private String jwtSecretFallback;

    @PostConstruct
    void validateBankEncryptionKey() {
        boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        if (bankEncryptionSecret == null || bankEncryptionSecret.isBlank()) {
            if (!isProd && jwtSecretFallback != null && !jwtSecretFallback.isBlank()) {
                bankEncryptionSecret = jwtSecretFallback;
            }
        }
        if (isProd && (bankEncryptionSecret == null || bankEncryptionSecret.isBlank()
                || "nexora-default-bank-encryption-key".equals(bankEncryptionSecret)
                || bankEncryptionSecret.startsWith("dev-only"))) {
            throw new IllegalStateException("BANK_ENCRYPTION_KEY (app.security.bank-encryption-key) must be configured in production");
        }
    }

    public record FilePayload(byte[] data, String filename, String contentType) {}

    // =========================================================================
    // Document Configuration & Verification
    // =========================================================================

    @Transactional
    public List<DocumentConfigDto> listDocumentConfigs() {
        return listDocumentConfigs(null);
    }

    @Transactional
    public List<DocumentConfigDto> listDocumentConfigs(UUID templateId) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        configurableOnboardingService.ensureDefaultWorkflowConfigured(company);
        List<OnboardingDocumentConfig> list = templateId != null
                ? documentConfigRepository.findAllByCompanyIdAndTemplateIdOrderByCategoryAscDocumentNameAsc(companyId, templateId)
                : documentConfigRepository.findAllByCompanyIdAndTemplateIsNullOrderByCategoryAscDocumentNameAsc(companyId);
        return list.stream().map(this::toDocConfigDto).toList();
    }

    @Transactional
    public DocumentConfigDto createDocumentConfig(CreateDocumentConfigRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        OnboardingStage stage = request.getStageId() != null
                ? stageRepository.findByIdAndCompanyId(request.getStageId(), companyId).orElse(null)
                : null;
        OnboardingTemplate template = request.getTemplateId() != null
                ? templateRepository.findByIdAndCompanyId(request.getTemplateId(), companyId).orElse(stage != null ? stage.getTemplate() : null)
                : (stage != null ? stage.getTemplate() : null);
        OnboardingDocumentConfig saved = documentConfigRepository.save(OnboardingDocumentConfig.builder()
                .company(company)
                .template(template)
                .category(request.getCategory().trim().toUpperCase(Locale.ROOT))
                .documentName(request.getDocumentName().trim())
                .description(request.getDescription())
                .mandatory(request.isMandatory())
                .verificationRequired(request.isVerificationRequired())
                .active(request.getActive() == null || request.getActive())
                .stage(stage)
                .stageCode(stage != null ? stage.getCode() : null)
                .uploadedByRole(request.getUploadedByRole() != null && !request.getUploadedByRole().isBlank()
                        ? request.getUploadedByRole().trim().toUpperCase(Locale.ROOT) : "EMPLOYEE")
                .sortOrder(request.getSortOrder() != null ? request.getSortOrder() : 1)
                .build());
        return toDocConfigDto(saved);
    }

    @Transactional
    public DocumentConfigDto updateDocumentConfig(UUID configId, CreateDocumentConfigRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingDocumentConfig cfg = documentConfigRepository.findByIdAndCompanyId(configId, companyId)
                .orElseThrow(() -> ApiException.notFound("Document configuration not found"));
        cfg.setCategory(request.getCategory().trim().toUpperCase(Locale.ROOT));
        cfg.setDocumentName(request.getDocumentName().trim());
        if (request.getDescription() != null) cfg.setDescription(request.getDescription());
        cfg.setMandatory(request.isMandatory());
        cfg.setVerificationRequired(request.isVerificationRequired());
        if (request.getActive() != null) cfg.setActive(request.getActive());
        if (request.getStageId() != null) {
            OnboardingStage stage = stageRepository.findByIdAndCompanyId(request.getStageId(), companyId).orElse(null);
            cfg.setStage(stage);
            cfg.setStageCode(stage != null ? stage.getCode() : null);
        }
        if (request.getUploadedByRole() != null && !request.getUploadedByRole().isBlank()) {
            cfg.setUploadedByRole(request.getUploadedByRole().trim().toUpperCase(Locale.ROOT));
        }
        if (request.getSortOrder() != null) cfg.setSortOrder(request.getSortOrder());
        return toDocConfigDto(documentConfigRepository.save(cfg));
    }

    @Transactional
    public void deleteDocumentConfig(UUID configId) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingDocumentConfig cfg = documentConfigRepository.findByIdAndCompanyId(configId, companyId)
                .orElseThrow(() -> ApiException.notFound("Document configuration not found"));
        // Safely unlink historical uploaded documents so existing onboarding records are never lost
        documentRepository.unlinkConfigFromDocuments(companyId, configId);
        documentConfigRepository.delete(cfg);
    }

    @Transactional
    public List<OnboardingDocumentDto> listDocuments(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        if (onboardingId != null) {
            onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                    .ifPresent(onboardingService::ensureOnboardingInitialized);
        } else {
            onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId)
                    .forEach(onboardingService::ensureOnboardingInitialized);
        }
        List<OnboardingDocumentRepository.MetadataView> docs = onboardingId != null
                ? documentRepository.findAllMetadataByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId)
                : documentRepository.findAllMetadataByCompanyIdOrderByCreatedAtDesc(companyId);
        return docs.stream().map(this::toDocDto).toList();
    }

    @Transactional
    public OnboardingDocumentDto requestDocumentForHire(UUID onboardingId, CreateDocumentConfigRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        OnboardingStage stage = request.getStageId() != null
                ? stageRepository.findByIdAndCompanyId(request.getStageId(), companyId).orElse(record.getCurrentStage())
                : record.getCurrentStage();
        OnboardingDocument saved = documentRepository.save(OnboardingDocument.builder()
                .onboarding(record)
                .company(record.getCompany())
                .category(request.getCategory().trim().toUpperCase(Locale.ROOT))
                .documentName(request.getDocumentName().trim())
                .stage(stage)
                .stageCode(stage != null ? stage.getCode() : null)
                .status(OnboardingDocumentStatus.PENDING_UPLOAD)
                .remarks(request.getDescription())
                .build());
        onboardingService.createNotification(record.getCompany(), record, record.getCandidateUser(),
                "Additional Document Requested: " + saved.getDocumentName(),
                "HR requested an additional document: '" + saved.getDocumentName() + "'. Please upload it in My Onboarding.",
                "DOCUMENT_REQUESTED");
        onboardingService.logActivity(record.getCompany(), record, actor.getId(), actor.getEmail(),
                "DOCUMENT_REQUESTED", "ONBOARDING_DOCUMENT", saved.getId().toString(),
                "Requested additional document: " + saved.getDocumentName());
        configurableOnboardingService.evaluateStageProgression(record);
        return toDocDto(saved);
    }

    @Transactional
    public OnboardingDocumentDto uploadDocumentForHire(UUID onboardingId, UUID documentId, String category, String documentName, MultipartFile file, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        return saveUploadedDocument(record, documentId, category, documentName, file, actor);
    }

    @Transactional
    public OnboardingDocumentDto reviewDocument(UUID documentId, DocumentReviewRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingDocument doc = documentRepository.findByIdAndCompanyId(documentId, companyId)
                .orElseThrow(() -> ApiException.notFound("Document not found"));

        if (request.getStatus() == OnboardingDocumentStatus.REJECTED || request.getStatus() == OnboardingDocumentStatus.REUPLOAD_REQUESTED) {
            if (request.getRemarks() == null || request.getRemarks().isBlank()) {
                throw ApiException.badRequest("Remarks / rejection reason is required when rejecting or requesting re-upload");
            }
            doc.setRejectionReason(request.getRemarks().trim());
        } else {
            doc.setRejectionReason(null);
        }

        User verifier = userRepository.findById(actor.getId()).orElse(null);
        doc.setStatus(request.getStatus());
        doc.setVerifiedBy(verifier);
        doc.setVerifiedAt(Instant.now());
        OnboardingDocument saved = documentRepository.save(doc);

        verificationRepository.save(DocumentVerification.builder()
                .document(saved)
                .company(saved.getCompany())
                .action(request.getStatus().name())
                .remarks(request.getRemarks())
                .actedBy(verifier)
                .actedAt(Instant.now())
                .build());

        onboardingService.createNotification(saved.getCompany(), saved.getOnboarding(), saved.getOnboarding().getCandidateUser(),
                "Document Verification Update: " + saved.getDocumentName(),
                "Your document '" + saved.getDocumentName() + "' status is now " + request.getStatus().name()
                        + (request.getRemarks() != null ? " (" + request.getRemarks() + ")" : ""),
                "DOCUMENT_VERIFICATION");

        onboardingService.logActivity(saved.getCompany(), saved.getOnboarding(), actor.getId(), actor.getEmail(),
                "DOCUMENT_" + request.getStatus().name(), "ONBOARDING_DOCUMENT", saved.getId().toString(),
                "Reviewed document " + saved.getDocumentName() + " -> " + request.getStatus().name());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "DOCUMENT_" + request.getStatus().name(), "ONBOARDING_DOCUMENT", saved.getId().toString(),
                "Document " + saved.getDocumentName(), null);
        onboardingService.syncWorkflowTasks(saved.getOnboarding());
        configurableOnboardingService.evaluateStageProgression(saved.getOnboarding());

        return toDocDto(saved);
    }

    @Transactional(readOnly = true)
    public List<DocumentVerificationLogDto> getDocumentHistory(UUID documentId) {
        UUID companyId = TenantContext.requireCompanyId();
        return verificationRepository.findAllByDocumentIdAndCompanyIdOrderByActedAtDesc(documentId, companyId)
                .stream()
                .map(v -> DocumentVerificationLogDto.builder()
                        .id(v.getId())
                        .documentId(v.getDocument().getId())
                        .action(v.getAction())
                        .remarks(v.getRemarks())
                        .actedBy(v.getActedBy() != null ? v.getActedBy().getId() : null)
                        .actedByName(v.getActedBy() != null ? v.getActedBy().getFullName() : null)
                        .actedAt(v.getActedAt())
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public FilePayload downloadCompanyDocument(UUID documentId) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingDocument doc = documentRepository.findByIdAndCompanyId(documentId, companyId)
                .orElseThrow(() -> ApiException.notFound("Document not found"));
        if (doc.getFileData() == null || doc.getFileData().length == 0) {
            throw ApiException.notFound("No file uploaded for this document");
        }
        return new FilePayload(doc.getFileData(), doc.getFileName() != null ? doc.getFileName() : "document.pdf",
                doc.getContentType() != null ? doc.getContentType() : "application/octet-stream");
    }

    // =========================================================================
    // Agreements & E-Signatures
    // =========================================================================

    @Transactional(readOnly = true)
    public List<AgreementDto> listAgreements() {
        UUID companyId = TenantContext.requireCompanyId();
        return agreementRepository.findAllMetadataByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .map(this::toAgreementDto).toList();
    }

    @Transactional
    public AgreementDto createAgreement(CreateAgreementRequest request, MultipartFile file, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User creator = userRepository.findById(actor.getId()).orElse(null);

        byte[] data = null;
        String fname = null;
        String ctype = null;
        if (file != null && !file.isEmpty()) {
            validateFile(file);
            try {
                data = file.getBytes();
                fname = file.getOriginalFilename();
                ctype = file.getContentType();
            } catch (IOException e) {
                throw ApiException.badRequest("Failed to read agreement file");
            }
        }

        Agreement saved = agreementRepository.save(Agreement.builder()
                .company(company)
                .title(request.getTitle().trim())
                .agreementType(request.getAgreementType())
                .version(request.getVersion() != null && !request.getVersion().isBlank() ? request.getVersion().trim() : "1.0")
                .contentText(request.getContentText())
                .fileName(fname)
                .contentType(ctype)
                .fileData(data)
                .mandatory(request.isMandatory())
                .active(true)
                .expiryDays(request.getExpiryDays())
                .createdBy(creator)
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "AGREEMENT_CREATED", "AGREEMENT", saved.getId().toString(),
                "Created agreement template: " + saved.getTitle(), null);
        return toAgreementDto(saved);
    }

    @Transactional
    public void deleteAgreement(UUID agreementId) {
        UUID companyId = TenantContext.requireCompanyId();
        Agreement agr = agreementRepository.findByIdAndCompanyId(agreementId, companyId)
                .orElseThrow(() -> ApiException.notFound("Agreement not found"));
        agreementRepository.delete(agr);
    }

    @Transactional(readOnly = true)
    public List<AgreementSignatureDto> listAgreementSignatures(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        List<AgreementSignatureRepository.MetadataView> list = onboardingId != null
                ? agreementSignatureRepository.findAllMetadataByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId)
                : agreementSignatureRepository.findAllMetadataByCompanyIdOrderByCreatedAtDesc(companyId);
        return list.stream().map(this::toSignatureDto).toList();
    }

    @Transactional
    public AgreementSignatureDto assignAgreement(UUID onboardingId, AssignAgreementRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        Agreement agr = agreementRepository.findByIdAndCompanyId(request.getAgreementId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Agreement template not found"));

        if (agreementSignatureRepository.existsByOnboardingIdAndAgreementId(onboardingId, agr.getId())) {
            throw ApiException.conflict("Agreement is already assigned to this onboarding record");
        }

        String provider = request.getProviderName() != null && !request.getProviderName().isBlank()
                ? request.getProviderName().trim() : "INTERNAL_ESIGN_READY";

        AgreementSignature saved = agreementSignatureRepository.save(AgreementSignature.builder()
                .onboarding(record)
                .agreement(agr)
                .company(record.getCompany())
                .status(AgreementSignatureStatus.SENT_FOR_SIGNATURE)
                .providerName(provider)
                .externalEnvelopeId("ENV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT))
                .providerStatus("AWAITING_SIGNER")
                .expiresAt(agr.getExpiryDays() != null ? Instant.now().plus(Duration.ofDays(agr.getExpiryDays())) : null)
                .build());

        onboardingService.createNotification(record.getCompany(), record, record.getCandidateUser(),
                "Agreement Assigned: " + agr.getTitle(),
                "Please review and sign '" + agr.getTitle() + "' in your onboarding portal.",
                "AGREEMENT_ASSIGNED");
        onboardingService.logActivity(record.getCompany(), record, actor.getId(), actor.getEmail(),
                "AGREEMENT_ASSIGNED", "AGREEMENT_SIGNATURE", saved.getId().toString(),
                "Assigned agreement " + agr.getTitle() + " (provider=" + provider + ")");
        onboardingService.syncWorkflowTasks(record);
        return toSignatureDto(saved);
    }

    @Transactional(readOnly = true)
    public FilePayload downloadSignedAgreement(UUID signatureId) {
        UUID companyId = TenantContext.requireCompanyId();
        AgreementSignature sig = agreementSignatureRepository.findByIdAndCompanyId(signatureId, companyId)
                .orElseThrow(() -> ApiException.notFound("Agreement signature record not found"));
        return buildSignatureDownloadPayload(sig);
    }

    // =========================================================================
    // IT & Asset Allocation
    // =========================================================================

    @Transactional
    public OnboardingWorkspaceDto getOnboardingWorkspace(UUID onboardingId, UserPrincipal principal) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));

        onboardingService.ensureOnboardingInitialized(record);
        configurableOnboardingService.evaluateStageProgression(record);

        List<OnboardingTask> tasks = onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId);
        OnboardingRecordResponse recordDto = onboardingService.toRecordResponse(record, tasks);

        List<OnboardingStageDto> stages = configurableOnboardingService.listStages(true, null);

        List<OnboardingDocumentDto> docs = hasPerm(principal, "onboarding.documents.view")
                ? documentRepository.findAllMetadataByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId)
                        .stream().map(this::toDocDto).toList()
                : List.of();

        boolean canViewAgreements = hasPerm(principal, "onboarding.agreements.view");
        List<AgreementDto> agreements = canViewAgreements
                ? agreementRepository.findAllMetadataByCompanyIdOrderByCreatedAtDesc(companyId)
                        .stream().map(this::toAgreementDto).toList()
                : List.of();
        List<AgreementSignatureDto> signatures = canViewAgreements
                ? agreementSignatureRepository.findAllMetadataByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId)
                        .stream().map(this::toSignatureDto).toList()
                : List.of();

        boolean canViewIt = hasPerm(principal, "onboarding.it.view");
        ITProvisioningDto itDto = canViewIt
                ? itProvisioningRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                        .map(this::toITDto).orElse(null)
                : null;
        List<AssetAllocationDto> assets = canViewIt
                ? assetAllocationRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId)
                        .stream().map(this::toAssetDto).toList()
                : List.of();

        boolean canViewPayroll = hasPerm(principal, "onboarding.payroll.view");
        boolean canViewBankHistory = canViewPayroll
                || hasPerm(principal, "onboarding.payroll.manage")
                || hasPerm(principal, "onboarding.payroll.approve");
        PayrollOnboardingDto payrollDto = canViewPayroll
                ? payrollRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                        .map(this::toPayrollDto).orElse(null)
                : null;
        List<BankChangeRequestDto> bankChangeRequests = canViewBankHistory
                ? bankChangeRequestRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(onboardingId, companyId)
                        .stream().map(this::toBankChangeDto).toList()
                : List.of();
        List<BankVerificationHistoryDto> bankHistory = canViewBankHistory
                ? bankVerificationHistoryRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(onboardingId, companyId)
                        .stream().map(this::toBankHistoryDto).toList()
                : List.of();

        boolean canViewOrientation = hasPerm(principal, "onboarding.orientation.view");
        List<OrientationSessionDto> sessions = canViewOrientation
                ? orientationSessionRepository.findAllByOnboardingIdAndCompanyIdOrderByScheduledAtAsc(onboardingId, companyId)
                        .stream().map(this::toOrientSessionDto).toList()
                : List.of();
        List<TrainingAssignmentDto> trainings = canViewOrientation
                ? trainingAssignmentRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId)
                        .stream().map(this::toTrainingDto).toList()
                : List.of();

        return OnboardingWorkspaceDto.builder()
                .record(recordDto)
                .enabledModules(moduleService.listCompanyModules(companyId))
                .stages(stages)
                .documents(docs)
                .agreements(agreements)
                .signatures(signatures)
                .itProvisioning(itDto)
                .assets(assets)
                .payroll(payrollDto)
                .bankChangeRequests(bankChangeRequests)
                .bankVerificationHistory(bankHistory)
                .orientationSessions(sessions)
                .trainings(trainings)
                .history(onboardingService.getOnboardingHistory(onboardingId))
                .departments(hasPerm(principal, "company.users.view") || hasPerm(principal, "company.departments.manage")
                        ? companyUserService.listDepartments() : List.of())
                .companyUsers(hasPerm(principal, "company.users.view")
                        ? companyUserService.listCompanyUsers() : List.of())
                .templates(hasPerm(principal, "onboarding.settings.view") || hasPerm(principal, "onboarding.hires.view")
                        ? onboardingService.listTemplates() : List.of())
                .build();
    }

    private boolean hasPerm(UserPrincipal principal, String permission) {
        return principal != null && principal.getAuthorities().stream()
                .anyMatch(a -> permission.equals(a.getAuthority()));
    }

    @Transactional
    public List<ITProvisioningDto> listITProvisionings() {
        return listITProvisionings(null);
    }

    @Transactional
    public List<ITProvisioningDto> listITProvisionings(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        if (onboardingId != null) {
            onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                    .ifPresent(onboardingService::ensureOnboardingInitialized);
            return itProvisioningRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                    .map(it -> List.of(toITDto(it)))
                    .orElse(List.of());
        }
        onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId)
                .forEach(onboardingService::ensureOnboardingInitialized);
        return itProvisioningRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId)
                .stream().map(this::toITDto).toList();
    }

    @Transactional
    public ITProvisioningDto upsertITProvisioning(UUID onboardingId, UpdateITProvisioningRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));

        ITProvisioning it = itProvisioningRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                .orElseGet(() -> ITProvisioning.builder().onboarding(record).company(record.getCompany()).build());

        if (request.getCorporateEmail() != null) it.setCorporateEmail(request.getCorporateEmail().trim());
        if (request.getEmailStatus() != null) it.setEmailStatus(request.getEmailStatus().trim().toUpperCase(Locale.ROOT));
        if (request.getSsoAccountId() != null) it.setSsoAccountId(request.getSsoAccountId().trim());
        if (request.getSsoStatus() != null) it.setSsoStatus(request.getSsoStatus().trim().toUpperCase(Locale.ROOT));
        if (request.getApplicationAccess() != null) it.setApplicationAccess(request.getApplicationAccess());
        if (request.getIdCardNumber() != null) it.setIdCardNumber(request.getIdCardNumber().trim());
        if (request.getIdCardStatus() != null) it.setIdCardStatus(request.getIdCardStatus().trim().toUpperCase(Locale.ROOT));
        if (request.getSoftwareLicenses() != null) it.setSoftwareLicenses(request.getSoftwareLicenses());
        if (request.getNotes() != null) it.setNotes(request.getNotes());
        it.setProvisionedBy(userRepository.findById(actor.getId()).orElse(null));
        it.setProvisionedAt(Instant.now());

        ITProvisioning saved = itProvisioningRepository.save(it);
        onboardingService.logActivity(record.getCompany(), record, actor.getId(), actor.getEmail(),
                "IT_PROVISIONING_UPDATED", "IT_PROVISIONING", saved.getId().toString(),
                "Updated IT provisioning (email=" + saved.getEmailStatus() + ", sso=" + saved.getSsoStatus() + ")");
        onboardingService.syncWorkflowTasks(record);
        return toITDto(saved);
    }

    @Transactional(readOnly = true)
    public List<AssetAllocationDto> listAssetAllocations(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        List<AssetAllocationReference> list = onboardingId != null
                ? assetAllocationRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId)
                : assetAllocationRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        return list.stream().map(this::toAssetDto).toList();
    }

    @Transactional
    public AssetAllocationDto createAssetAllocation(UUID onboardingId, CreateAssetAllocationRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));

        UUID targetAssetId = request.getAssetId() != null ? request.getAssetId() : request.getExternalAssetId();
        if (targetAssetId == null) {
            throw ApiException.badRequest("Please select an available asset from Asset Management");
        }

        boolean reserve = Boolean.TRUE.equals(request.getReserve());
        AssetAllocation allocation = assetService.allocateAssetForOnboarding(
                targetAssetId,
                record,
                reserve,
                request.getAllocationDate(),
                request.getExpectedReturnDate(),
                request.getNotes(),
                actor
        );
        Asset invAsset = allocation.getAsset();

        AssetAllocationReference saved = assetAllocationRepository.save(AssetAllocationReference.builder()
                .onboarding(record)
                .company(record.getCompany())
                .assetType(invAsset.getCategory())
                .assetName(invAsset.getName())
                .assetTag(invAsset.getAssetCode())
                .externalAssetId(invAsset.getId())
                .assetAllocation(allocation)
                .serialNumber(invAsset.getSerialNumber())
                .status(reserve ? AssetAllocationStatus.RESERVED : AssetAllocationStatus.ALLOCATED)
                .allocatedBy(userRepository.findById(actor.getId()).orElse(null))
                .allocatedAt(Instant.now())
                .notes(request.getNotes())
                .build());

        onboardingService.createNotification(record.getCompany(), record, record.getCandidateUser(),
                (reserve ? "Asset Reserved: " : "Asset Allocated: ") + saved.getAssetName(),
                saved.getAssetType() + " (" + invAsset.getAssetCode() + ") has been "
                        + (reserve ? "reserved" : "allocated") + " for you.",
                "ASSET_ALLOCATED");
        onboardingService.logActivity(record.getCompany(), record, actor.getId(), actor.getEmail(),
                reserve ? "ASSET_RESERVED" : "ASSET_ALLOCATED", "ASSET_ALLOCATION", saved.getId().toString(),
                (reserve ? "Reserved " : "Allocated ") + saved.getAssetType() + ": " + saved.getAssetName() + " (" + invAsset.getAssetCode() + ")");
        onboardingService.syncWorkflowTasks(record);
        return toAssetDto(saved);
    }

    @Transactional
    public AssetAllocationDto updateAssetStatus(UUID assetId, UpdateAssetStatusRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        AssetAllocationReference asset = assetAllocationRepository.findByIdAndCompanyId(assetId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset allocation not found"));

        if (request.getStatus() == AssetAllocationStatus.RETURNED) {
            if (asset.getAssetAllocation() != null) {
                assetService.returnAsset(
                        asset.getAssetAllocation().getId(),
                        new ReturnAssetRequest(
                                request.getReturnDate(),
                                request.getConditionAtReturn(),
                                request.getRequiresMaintenance(),
                                request.getNotes()
                        ),
                        actor
                );
                AssetAllocationReference refreshed = assetAllocationRepository.findByIdAndCompanyId(assetId, companyId)
                        .orElse(asset);
                onboardingService.logActivity(refreshed.getCompany(), refreshed.getOnboarding(), actor.getId(), actor.getEmail(),
                        "ASSET_RETURNED", "ASSET_ALLOCATION", refreshed.getId().toString(),
                        "Returned asset " + refreshed.getAssetName() + (refreshed.getAssetTag() != null ? " (" + refreshed.getAssetTag() + ")" : ""));
                onboardingService.syncWorkflowTasks(refreshed.getOnboarding());
                return toAssetDto(refreshed);
            }
            asset.setStatus(AssetAllocationStatus.RETURNED);
        } else if (request.getStatus() == AssetAllocationStatus.ALLOCATED
                && (asset.getStatus() == AssetAllocationStatus.RESERVED || asset.getStatus() == AssetAllocationStatus.REQUESTED)) {
            if (asset.getAssetAllocation() != null) {
                assetService.confirmOnboardingAllocation(asset.getAssetAllocation().getId(), actor);
            }
            asset.setStatus(AssetAllocationStatus.ALLOCATED);
        } else {
            asset.setStatus(request.getStatus());
        }

        if (request.getAssetTag() != null) asset.setAssetTag(request.getAssetTag());
        if (request.getSerialNumber() != null) asset.setSerialNumber(request.getSerialNumber());
        if (request.getNotes() != null) asset.setNotes(request.getNotes());
        if (request.getStatus() == AssetAllocationStatus.ACKNOWLEDGED && asset.getAcknowledgedAt() == null) {
            asset.setAcknowledgedAt(Instant.now());
        }
        AssetAllocationReference saved = assetAllocationRepository.save(asset);
        onboardingService.syncWorkflowTasks(saved.getOnboarding());
        return toAssetDto(saved);
    }

    // =========================================================================
    // Payroll & Bank Setup
    // =========================================================================

    @Transactional
    public List<PayrollOnboardingDto> listPayrollDetails() {
        return listPayrollDetails(null);
    }

    @Transactional
    public List<PayrollOnboardingDto> listPayrollDetails(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        if (onboardingId != null) {
            onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                    .ifPresent(onboardingService::ensureOnboardingInitialized);
            return payrollRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                    .map(p -> List.of(toPayrollDto(p)))
                    .orElse(List.of());
        }
        onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId)
                .forEach(onboardingService::ensureOnboardingInitialized);
        List<PayrollOnboardingDetails> list = payrollRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        if (list.isEmpty()) {
            return List.of();
        }
        Set<UUID> approvedChangeOnboardingIds = bankChangeRequestRepository.findOnboardingIdsByStatusAndOnboardingIdIn(
                list.stream().map(p -> p.getOnboarding().getId()).collect(Collectors.toSet()),
                "APPROVED"
        );
        return list.stream().map(p -> toPayrollDto(p, approvedChangeOnboardingIds.contains(p.getOnboarding().getId()))).toList();
    }

    @Transactional
    public PayrollOnboardingDto updatePayrollDetails(UUID onboardingId, UpdatePayrollRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        PayrollOnboardingDetails payroll = payrollRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                .orElseGet(() -> PayrollOnboardingDetails.builder()
                        .onboarding(record)
                        .company(record.getCompany())
                        .offeredCtc(record.getOfferedCtc())
                        .build());

        boolean wasVerified = payroll.getStatus() == PayrollSetupStatus.VERIFIED;
        String prevBank = String.valueOf(payroll.getBankName()) + "|" + String.valueOf(payroll.getAccountHolderName())
                + "|" + String.valueOf(payroll.getIfscOrRoutingCode()) + "|" + String.valueOf(payroll.getPanNumber());
        applyPayrollUpdate(payroll, request);
        String nextBank = String.valueOf(payroll.getBankName()) + "|" + String.valueOf(payroll.getAccountHolderName())
                + "|" + String.valueOf(payroll.getIfscOrRoutingCode()) + "|" + String.valueOf(payroll.getPanNumber());
        if (wasVerified && (!prevBank.equals(nextBank) || (request.getAccountNumber() != null && !request.getAccountNumber().isBlank()))) {
            payroll.setStatus(PayrollSetupStatus.AWAITING_REVERIFICATION);
            User actorUser = userRepository.findById(actor.getId()).orElse(null);
            recordBankHistory(payroll, "EDITED_REQUIRES_REVERIFICATION", payroll.getStatus().name(), actorUser,
                    "Verified bank details modified by HR; re-verification required");
        }
        PayrollOnboardingDetails saved = payrollRepository.save(payroll);
        onboardingService.logActivity(record.getCompany(), record, actor.getId(), actor.getEmail(),
                "PAYROLL_DETAILS_UPDATED", "PAYROLL_ONBOARDING", saved.getId().toString(),
                "Updated payroll and bank setup");
        onboardingService.syncWorkflowTasks(record);
        return toPayrollDto(saved);
    }

    @Transactional
    public PayrollOnboardingDto reviewPayrollDetails(UUID onboardingId, ReviewPayrollRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        PayrollOnboardingDetails payroll = payrollRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Payroll details not found"));

        if ((request.getStatus() == PayrollSetupStatus.REJECTED || request.getStatus() == PayrollSetupStatus.CORRECTION_REQUIRED)
                && (request.getRejectionReason() == null || request.getRejectionReason().isBlank())) {
            throw ApiException.badRequest("Reason / remarks are required when rejecting or requesting correction");
        }
        payroll.setStatus(request.getStatus());
        payroll.setRejectionReason((request.getStatus() == PayrollSetupStatus.REJECTED || request.getStatus() == PayrollSetupStatus.CORRECTION_REQUIRED)
                ? request.getRejectionReason() : null);
        if (request.getStatus() == PayrollSetupStatus.VERIFIED || request.getStatus() == PayrollSetupStatus.APPROVED) {
            boolean hasSubmittedBank = payroll.getStatus() != PayrollSetupStatus.PENDING
                    && payroll.getBankName() != null && !payroll.getBankName().isBlank()
                    && payroll.getAccountHolderName() != null && !payroll.getAccountHolderName().isBlank()
                    && payroll.getAccountNumberMasked() != null && !payroll.getAccountNumberMasked().isBlank()
                    && payroll.getIfscOrRoutingCode() != null && !payroll.getIfscOrRoutingCode().isBlank();
            if (!hasSubmittedBank) {
                throw ApiException.badRequest("Cannot verify bank details before the employee has submitted them");
            }
            payroll.setChangeRequestStatus(null);
        }
        User reviewer = userRepository.findById(actor.getId()).orElse(null);
        payroll.setVerifiedBy(reviewer);
        payroll.setVerifiedAt(Instant.now());

        PayrollOnboardingDetails saved = payrollRepository.save(payroll);
        recordBankHistory(saved, "HR_" + request.getStatus().name(), saved.getStatus().name(), reviewer, request.getRejectionReason());
        notifyEmployeeBankEvent(saved.getOnboarding(),
                "Bank Details " + request.getStatus().name().replace('_', ' '),
                (request.getStatus() == PayrollSetupStatus.VERIFIED || request.getStatus() == PayrollSetupStatus.APPROVED)
                        ? "Your bank details have been verified and locked for payroll."
                        : "HR reviewed your bank details (" + request.getStatus().name() + "): " + request.getRejectionReason());
        onboardingService.logActivity(saved.getCompany(), saved.getOnboarding(), actor.getId(), actor.getEmail(),
                "PAYROLL_" + request.getStatus().name(), "PAYROLL_ONBOARDING", saved.getId().toString(),
                "Reviewed payroll setup -> " + request.getStatus().name());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "PAYROLL_" + request.getStatus().name(), "PAYROLL_ONBOARDING", saved.getId().toString(),
                "Payroll setup " + request.getStatus().name(), null);
        onboardingService.syncWorkflowTasks(saved.getOnboarding());
        return toPayrollDto(saved);
    }

    @Transactional
    public BankChangeRequestDto requestBankChange(UUID onboardingId, CreateBankChangeRequest request, UserPrincipal principal) {
        OnboardingRecord record = requireOwnedOnboarding(onboardingId, principal.getId());
        PayrollOnboardingDetails payroll = payrollRepository.findByOnboardingId(onboardingId)
                .orElseThrow(() -> ApiException.notFound("Bank details record not found"));
        if (payroll.getStatus() != PayrollSetupStatus.VERIFIED && payroll.getStatus() != PayrollSetupStatus.APPROVED) {
            throw ApiException.badRequest("Change request is only required after bank details are verified");
        }
        if (bankChangeRequestRepository.findTopByOnboardingIdAndStatusOrderByCreatedAtDesc(onboardingId, "PENDING").isPresent()) {
            throw ApiException.badRequest("A bank change request is already pending HR review");
        }
        User requester = userRepository.findById(principal.getId()).orElseThrow(() -> ApiException.notFound("User not found"));
        String snapshot = String.format("{\"bankName\":\"%s\",\"accountNumberMasked\":\"%s\",\"ifsc\":\"%s\",\"branchName\":\"%s\"}",
                Optional.ofNullable(payroll.getBankName()).orElse(""),
                Optional.ofNullable(payroll.getAccountNumberMasked()).orElse(""),
                Optional.ofNullable(payroll.getIfscOrRoutingCode()).orElse(""),
                Optional.ofNullable(payroll.getBranchName()).orElse(""));
        BankChangeRequest saved = bankChangeRequestRepository.save(BankChangeRequest.builder()
                .company(record.getCompany())
                .onboarding(record)
                .payrollDetails(payroll)
                .requestedBy(requester)
                .reason(request.getReason().trim())
                .status("PENDING")
                .previousBankSnapshotJson(snapshot)
                .build());
        payroll.setChangeRequestStatus("CHANGE_REQUESTED");
        payrollRepository.save(payroll);
        recordBankHistory(payroll, "CHANGE_REQUESTED", payroll.getStatus().name(), requester, request.getReason().trim());
        onboardingService.logActivity(record.getCompany(), record, principal.getId(), principal.getEmail(),
                "BANK_CHANGE_REQUESTED", "PAYROLL_ONBOARDING", saved.getId().toString(),
                "Employee requested bank details change: " + request.getReason().trim());
        auditService.log(record.getCompany().getId(), principal.getId(), principal.getEmail(),
                "BANK_CHANGE_REQUESTED", "PAYROLL_ONBOARDING", saved.getId().toString(),
                "Requested bank details change", null);
        return toBankChangeDto(saved);
    }

    @Transactional
    public BankChangeRequestDto reviewBankChangeRequest(UUID onboardingId, UUID requestId, ReviewBankChangeRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        BankChangeRequest bcr = bankChangeRequestRepository.findByIdAndCompanyId(requestId, companyId)
                .filter(r -> r.getOnboarding().getId().equals(onboardingId))
                .orElseThrow(() -> ApiException.notFound("Bank change request not found"));
        if (!"PENDING".equalsIgnoreCase(bcr.getStatus())) {
            throw ApiException.badRequest("Bank change request has already been reviewed");
        }
        String decision = request.getStatus().trim().toUpperCase(Locale.ROOT);
        if (!"APPROVED".equals(decision) && !"REJECTED".equals(decision)) {
            throw ApiException.badRequest("Decision must be APPROVED or REJECTED");
        }
        if ("REJECTED".equals(decision) && (request.getRemarks() == null || request.getRemarks().isBlank())) {
            throw ApiException.badRequest("Remarks are required when rejecting a bank change request");
        }
        User reviewer = userRepository.findById(actor.getId()).orElse(null);
        bcr.setStatus(decision);
        bcr.setReviewedBy(reviewer);
        bcr.setReviewedAt(Instant.now());
        bcr.setReviewRemarks(request.getRemarks());
        BankChangeRequest saved = bankChangeRequestRepository.save(bcr);

        PayrollOnboardingDetails payroll = bcr.getPayrollDetails();
        payroll.setChangeRequestStatus("APPROVED".equals(decision) ? "CHANGE_APPROVED" : "CHANGE_REJECTED");
        payrollRepository.save(payroll);

        recordBankHistory(payroll, "CHANGE_REQUEST_" + decision, payroll.getStatus().name(), reviewer, request.getRemarks());
        notifyEmployeeBankEvent(bcr.getOnboarding(),
                "Bank Change Request " + decision,
                "APPROVED".equals(decision)
                        ? "HR approved your bank change request. You may now submit updated bank details for re-verification."
                        : "HR rejected your bank change request: " + request.getRemarks());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "BANK_CHANGE_" + decision, "PAYROLL_ONBOARDING", saved.getId().toString(),
                "Reviewed bank change request -> " + decision, null);
        return toBankChangeDto(saved);
    }

    @Transactional(readOnly = true)
    public List<BankChangeRequestDto> listBankChangeRequests(UUID onboardingId, UserPrincipal actor, boolean isHr) {
        if (isHr) {
            UUID companyId = TenantContext.requireCompanyId();
            return bankChangeRequestRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(onboardingId, companyId)
                    .stream().map(this::toBankChangeDto).toList();
        }
        requireOwnedOnboarding(onboardingId, actor.getId());
        return bankChangeRequestRepository.findAllByOnboardingIdOrderByCreatedAtDesc(onboardingId)
                .stream().map(this::toBankChangeDto).toList();
    }

    @Transactional(readOnly = true)
    public List<BankVerificationHistoryDto> listBankVerificationHistory(UUID onboardingId, UserPrincipal actor, boolean isHr) {
        if (isHr) {
            UUID companyId = TenantContext.requireCompanyId();
            return bankVerificationHistoryRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtDesc(onboardingId, companyId)
                    .stream().map(this::toBankHistoryDto).toList();
        }
        requireOwnedOnboarding(onboardingId, actor.getId());
        return bankVerificationHistoryRepository.findAllByOnboardingIdOrderByCreatedAtDesc(onboardingId)
                .stream().map(this::toBankHistoryDto).toList();
    }

    // =========================================================================
    // Orientation & Training
    // =========================================================================

    @Transactional(readOnly = true)
    public List<OrientationTemplateDto> listOrientationTemplates() {
        UUID companyId = TenantContext.requireCompanyId();
        return orientationTemplateRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId)
                .stream().map(this::toOrientTplDto).toList();
    }

    @Transactional
    public OrientationTemplateDto createOrientationTemplate(CreateOrientationTemplateRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        return toOrientTplDto(orientationTemplateRepository.save(OrientationTemplate.builder()
                .company(company)
                .name(request.getName().trim())
                .description(request.getDescription())
                .defaultDurationMinutes(request.getDefaultDurationMinutes())
                .agenda(request.getAgenda())
                .materialsInfo(request.getMaterialsInfo())
                .active(true)
                .build()));
    }

    @Transactional
    public void deleteOrientationTemplate(UUID id) {
        UUID companyId = TenantContext.requireCompanyId();
        OrientationTemplate tpl = orientationTemplateRepository.findByIdAndCompanyId(id, companyId)
                .orElseThrow(() -> ApiException.notFound("Orientation template not found"));
        orientationTemplateRepository.delete(tpl);
    }

    @Transactional(readOnly = true)
    public List<OrientationSessionDto> listOrientationSessions(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        List<OrientationSession> list = onboardingId != null
                ? orientationSessionRepository.findAllByOnboardingIdAndCompanyIdOrderByScheduledAtAsc(onboardingId, companyId)
                : orientationSessionRepository.findAllByCompanyIdOrderByScheduledAtAscCreatedAtDesc(companyId);
        return list.stream().map(this::toOrientSessionDto).toList();
    }

    @Transactional
    public OrientationSessionDto createOrientationSession(CreateOrientationSessionRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(request.getOnboardingId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));

        OrientationTemplate tpl = request.getTemplateId() != null
                ? orientationTemplateRepository.findByIdAndCompanyId(request.getTemplateId(), companyId).orElse(null)
                : null;
        User coord = request.getCoordinatorUserId() != null
                ? userRepository.findById(request.getCoordinatorUserId()).orElse(null)
                : record.getCoordinatorUser();

        OrientationSession saved = orientationSessionRepository.save(OrientationSession.builder()
                .onboarding(record)
                .company(record.getCompany())
                .template(tpl)
                .sessionType(request.getSessionType())
                .title(request.getTitle().trim())
                .description(request.getDescription())
                .coordinatorUser(coord)
                .scheduledAt(request.getScheduledAt())
                .durationMinutes(request.getDurationMinutes() > 0 ? request.getDurationMinutes() : 60)
                .meetingLink(request.getMeetingLink())
                .location(request.getLocation())
                .materialsUrl(request.getMaterialsUrl())
                .status(OrientationSessionStatus.SCHEDULED)
                .attendanceStatus(AttendanceStatus.PENDING)
                .build());

        onboardingService.createNotification(record.getCompany(), record, record.getCandidateUser(),
                "Orientation Scheduled: " + saved.getTitle(),
                "You have an orientation session scheduled (" + saved.getSessionType() + ").",
                "ORIENTATION_SCHEDULED");
        onboardingService.logActivity(record.getCompany(), record, actor.getId(), actor.getEmail(),
                "ORIENTATION_SCHEDULED", "ORIENTATION_SESSION", saved.getId().toString(),
                "Scheduled " + saved.getSessionType() + ": " + saved.getTitle());
        onboardingService.syncWorkflowTasks(record);
        return toOrientSessionDto(saved);
    }

    @Transactional
    public OrientationSessionDto updateOrientationSession(UUID sessionId, UpdateOrientationSessionRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OrientationSession session = orientationSessionRepository.findByIdAndCompanyId(sessionId, companyId)
                .orElseThrow(() -> ApiException.notFound("Orientation session not found"));
        if (request.getStatus() != null) session.setStatus(request.getStatus());
        if (request.getAttendanceStatus() != null) session.setAttendanceStatus(request.getAttendanceStatus());
        if (request.getScheduledAt() != null) session.setScheduledAt(request.getScheduledAt());
        if (request.getMeetingLink() != null) session.setMeetingLink(request.getMeetingLink());
        if (request.getLocation() != null) session.setLocation(request.getLocation());
        if (request.getFeedback() != null) session.setFeedback(request.getFeedback());
        if (request.getFeedbackRating() != null) session.setFeedbackRating(request.getFeedbackRating());
        OrientationSession saved = orientationSessionRepository.save(session);
        onboardingService.syncWorkflowTasks(saved.getOnboarding());
        return toOrientSessionDto(saved);
    }

    @Transactional(readOnly = true)
    public List<TrainingAssignmentDto> listTrainingAssignments(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        List<TrainingAssignment> list = onboardingId != null
                ? trainingAssignmentRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId)
                : trainingAssignmentRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        return list.stream().map(this::toTrainingDto).toList();
    }

    @Transactional
    public TrainingAssignmentDto createTrainingAssignment(CreateTrainingAssignmentRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(request.getOnboardingId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        TrainingAssignment saved = trainingAssignmentRepository.save(TrainingAssignment.builder()
                .onboarding(record)
                .company(record.getCompany())
                .title(request.getTitle().trim())
                .description(request.getDescription())
                .materialUrl(request.getMaterialUrl())
                .dueDate(request.getDueDate())
                .status("ASSIGNED")
                .build());
        onboardingService.recalculateRecordStatus(record, companyId);
        return toTrainingDto(saved);
    }

    @Transactional
    public TrainingAssignmentDto completeTraining(UUID trainingId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        TrainingAssignment tr = trainingAssignmentRepository.findByIdAndCompanyId(trainingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Training assignment not found"));
        tr.setStatus("COMPLETED");
        tr.setCompletedAt(Instant.now());
        TrainingAssignment saved = trainingAssignmentRepository.save(tr);
        onboardingService.logActivity(saved.getCompany(), saved.getOnboarding(), actor.getId(), actor.getEmail(),
                "TRAINING_COMPLETED", "TRAINING_ASSIGNMENT", saved.getId().toString(),
                "Marked training '" + saved.getTitle() + "' as completed");
        onboardingService.recalculateRecordStatus(saved.getOnboarding(), companyId);
        return toTrainingDto(saved);
    }

    // =========================================================================
    // Self-Service Onboarding (Candidate / New Hire scoped to principal.getId())
    // =========================================================================

    private boolean isOnboardingOwner(OnboardingRecord record, UUID userId) {
        return record.getCandidateUser().getId().equals(userId)
                || (record.getEmployeeUser() != null && record.getEmployeeUser().getId().equals(userId));
    }

    private OnboardingRecord requireOwnedOnboarding(UUID onboardingId, UUID userId) {
        return onboardingRecordRepository.findByIdAndOwnerUserId(onboardingId, userId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
    }

    @Transactional
    public List<SelfServiceOnboardingResponse> getMyOnboardings(UserPrincipal principal) {
        List<OnboardingRecord> records = onboardingRecordRepository.findAllByOwnerUserIdOrderByCreatedAtDesc(principal.getId());
        return records.stream().map(r -> {
            onboardingService.ensureOnboardingInitialized(r);
            List<OnboardingTask> tasks = onboardingTaskRepository.findAllByOnboardingIdOrderByCreatedAtAsc(r.getId());
            EmployeeOnboardingProfile prof = employeeProfileRepository.findByOnboardingId(r.getId()).orElse(null);
            List<OnboardingDocumentRepository.MetadataView> docs = documentRepository.findAllMetadataByOnboardingIdOrderByCreatedAtAsc(r.getId());
            List<AgreementSignatureRepository.MetadataView> sigs = agreementSignatureRepository.findAllMetadataByOnboardingIdOrderByCreatedAtAsc(r.getId());
            ITProvisioning it = itProvisioningRepository.findByOnboardingId(r.getId()).orElse(null);
            List<AssetAllocationReference> assets = assetAllocationRepository.findAllByOnboardingIdOrderByCreatedAtAsc(r.getId());
            PayrollOnboardingDetails payroll = payrollRepository.findByOnboardingId(r.getId()).orElse(null);
            List<OrientationSession> sessions = orientationSessionRepository.findAllByOnboardingIdOrderByScheduledAtAsc(r.getId());
            List<TrainingAssignment> trainings = trainingAssignmentRepository.findAllByOnboardingIdOrderByCreatedAtAsc(r.getId());
            List<OnboardingNotification> notifs = notificationRepository.findTop30ByRecipientUserIdOrderByCreatedAtDesc(principal.getId());

            List<OnboardingTask> employeeTasks = tasks.stream()
                    .filter(t -> "EMPLOYEE".equalsIgnoreCase(t.getAssignedToType())
                            || t.getAssignedDepartment() == OnboardingDepartment.EMPLOYEE
                            || (t.getAssignedToUser() != null && t.getAssignedToUser().getId().equals(principal.getId())))
                    .toList();

            return SelfServiceOnboardingResponse.builder()
                    .record(onboardingService.toRecordResponse(r, tasks))
                    .profile(prof != null ? toEmpProfileDto(prof) : null)
                    .tasks(employeeTasks.stream().map(onboardingService::toTaskResponse).toList())
                    .documents(docs.stream().map(this::toDocDto).toList())
                    .agreements(sigs.stream().map(this::toSignatureDto).toList())
                    .itProvisioning(it != null ? toITDto(it) : null)
                    .assets(assets.stream().map(this::toAssetDto).toList())
                    .payroll(payroll != null ? toPayrollDto(payroll) : null)
                    .orientationSessions(sessions.stream().map(this::toOrientSessionDto).toList())
                    .trainings(trainings.stream().map(this::toTrainingDto).toList())
                    .notifications(notifs.stream().map(this::toNotifDto).toList())
                    .build();
        }).toList();
    }

    @Transactional
    public EmployeeOnboardingProfileDto updateMyProfile(UUID onboardingId, UpdateEmployeeProfileRequest request, UserPrincipal principal) {
        OnboardingRecord record = requireOwnedOnboarding(onboardingId, principal.getId());
        EmployeeOnboardingProfile prof = employeeProfileRepository.findByOnboardingId(onboardingId)
                .orElseGet(() -> EmployeeOnboardingProfile.builder()
                        .onboarding(record)
                        .company(record.getCompany())
                        .user(record.getCandidateUser())
                        .build());

        if (request.getPhone() != null) prof.setPhone(request.getPhone().trim());
        if (request.getPersonalEmail() != null) prof.setPersonalEmail(request.getPersonalEmail().trim());
        if (request.getDateOfBirth() != null) prof.setDateOfBirth(request.getDateOfBirth());
        if (request.getAddress() != null) prof.setAddress(request.getAddress().trim());
        if (request.getEmergencyContactName() != null) prof.setEmergencyContactName(request.getEmergencyContactName().trim());
        if (request.getEmergencyContactPhone() != null) prof.setEmergencyContactPhone(request.getEmergencyContactPhone().trim());
        if (request.getBloodGroup() != null) prof.setBloodGroup(request.getBloodGroup().trim());

        return toEmpProfileDto(employeeProfileRepository.save(prof));
    }

    @Transactional
    public OnboardingDocumentDto uploadMyDocument(UUID onboardingId, UUID documentId, String category, String documentName, MultipartFile file, UserPrincipal principal) {
        OnboardingRecord record = requireOwnedOnboarding(onboardingId, principal.getId());
        OnboardingDocumentDto dto = saveUploadedDocument(record, documentId, category, documentName, file, principal);
        configurableOnboardingService.evaluateStageProgression(record);
        return dto;
    }

    @Transactional
    public FilePayload downloadMyDocument(UUID documentId, UserPrincipal principal) {
        OnboardingDocument doc = documentRepository.findById(documentId)
                .filter(d -> isOnboardingOwner(d.getOnboarding(), principal.getId()))
                .orElseThrow(() -> ApiException.notFound("Document not found"));
        if (doc.getFileData() == null || doc.getFileData().length == 0) {
            throw ApiException.notFound("No file uploaded");
        }
        return new FilePayload(doc.getFileData(), doc.getFileName() != null ? doc.getFileName() : "document.pdf",
                doc.getContentType() != null ? doc.getContentType() : "application/octet-stream");
    }

    @Transactional
    public AgreementSignatureDto signMyAgreement(UUID signatureId, ESignatureRequest request, UserPrincipal principal) {
        AgreementSignature sig = agreementSignatureRepository.findById(signatureId)
                .filter(s -> isOnboardingOwner(s.getOnboarding(), principal.getId()))
                .orElseThrow(() -> ApiException.notFound("Agreement assignment not found"));

        if (sig.getStatus() == AgreementSignatureStatus.SIGNED) {
            return toSignatureDto(sig);
        }

        User signer = userRepository.findById(principal.getId()).orElse(null);
        sig.setStatus(AgreementSignatureStatus.SIGNED);
        sig.setProviderStatus("COMPLETED");
        if (request != null && request.getExternalEnvelopeId() != null) {
            sig.setExternalEnvelopeId(request.getExternalEnvelopeId());
        } else if (sig.getExternalEnvelopeId() == null) {
            sig.setExternalEnvelopeId("ENV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
        }
        sig.setSignedByUser(signer);
        sig.setSignedAt(Instant.now());
        sig.setSignatureMetadata(request != null ? request.getSignatureMetadata() : "Authenticated e-signature acceptance");

        String receipt = "SIGNED AGREEMENT RECEIPT\n"
                + "Agreement: " + sig.getAgreement().getTitle() + " (v" + sig.getAgreement().getVersion() + ")\n"
                + "Signer: " + principal.getFullName() + " <" + principal.getEmail() + ">\n"
                + "Provider: " + sig.getProviderName() + " | Envelope: " + sig.getExternalEnvelopeId() + "\n"
                + "Signed At (UTC): " + sig.getSignedAt() + "\n\n"
                + (sig.getAgreement().getContentText() != null ? sig.getAgreement().getContentText() : "");
        sig.setSignedFileName(sig.getAgreement().getTitle().replaceAll("[^a-zA-Z0-9_-]+", "_") + "_Signed.txt");
        sig.setSignedFileData(receipt.getBytes(StandardCharsets.UTF_8));

        AgreementSignature saved = agreementSignatureRepository.save(sig);
        onboardingService.logActivity(saved.getCompany(), saved.getOnboarding(), principal.getId(), principal.getEmail(),
                "AGREEMENT_SIGNED", "AGREEMENT_SIGNATURE", saved.getId().toString(),
                "Signed agreement " + saved.getAgreement().getTitle());
        onboardingService.syncWorkflowTasks(saved.getOnboarding());
        return toSignatureDto(saved);
    }

    @Transactional(readOnly = true)
    public FilePayload downloadMySignedAgreement(UUID signatureId, UserPrincipal principal) {
        AgreementSignature sig = agreementSignatureRepository.findById(signatureId)
                .filter(s -> isOnboardingOwner(s.getOnboarding(), principal.getId()))
                .orElseThrow(() -> ApiException.notFound("Agreement signature not found"));
        return buildSignatureDownloadPayload(sig);
    }

    @Transactional
    public PayrollOnboardingDto updateMyPayroll(UUID onboardingId, UpdatePayrollRequest request, UserPrincipal principal) {
        OnboardingRecord record = requireOwnedOnboarding(onboardingId, principal.getId());
        PayrollOnboardingDetails payroll = payrollRepository.findByOnboardingId(onboardingId)
                .orElseGet(() -> PayrollOnboardingDetails.builder()
                        .onboarding(record)
                        .company(record.getCompany())
                        .offeredCtc(record.getOfferedCtc())
                        .build());

        PayrollSetupStatus currentStatus = payroll.getStatus();
        if (currentStatus == PayrollSetupStatus.SUBMITTED || currentStatus == PayrollSetupStatus.AWAITING_REVERIFICATION) {
            throw ApiException.badRequest("Bank details are currently pending HR verification and cannot be modified");
        }
        boolean isReverification = false;
        if (currentStatus == PayrollSetupStatus.VERIFIED || currentStatus == PayrollSetupStatus.APPROVED) {
            BankChangeRequest approvedChange = bankChangeRequestRepository
                    .findTopByOnboardingIdAndStatusOrderByCreatedAtDesc(onboardingId, "APPROVED")
                    .orElseThrow(() -> ApiException.forbidden("Verified bank details are locked. Please request a bank details change from HR first."));
            approvedChange.setStatus("COMPLETED");
            bankChangeRequestRepository.save(approvedChange);
            isReverification = true;
        }

        applyPayrollUpdate(payroll, request);
        payroll.setRejectionReason(null);
        if (isReverification) {
            payroll.setStatus(PayrollSetupStatus.AWAITING_REVERIFICATION);
            payroll.setChangeRequestStatus("AWAITING_REVERIFICATION");
        } else {
            payroll.setStatus(PayrollSetupStatus.SUBMITTED);
        }
        PayrollOnboardingDetails saved = payrollRepository.save(payroll);
        User actor = userRepository.findById(principal.getId()).orElse(null);
        recordBankHistory(saved, isReverification ? "RESUBMITTED_FOR_REVERIFICATION" : "SUBMITTED",
                saved.getStatus().name(), actor, isReverification ? "Updated after approved change request" : "Initial submission");
        onboardingService.logActivity(record.getCompany(), record, principal.getId(), principal.getEmail(),
                "BANK_DETAILS_SUBMITTED", "PAYROLL_ONBOARDING", saved.getId().toString(),
                "Employee submitted bank details (" + saved.getStatus().name() + ")");
        onboardingService.syncWorkflowTasks(record);
        return toPayrollDto(saved);
    }

    @Transactional
    public AssetAllocationDto acknowledgeMyAsset(UUID assetId, UserPrincipal principal) {
        AssetAllocationReference asset = assetAllocationRepository.findById(assetId)
                .filter(a -> isOnboardingOwner(a.getOnboarding(), principal.getId()))
                .orElseThrow(() -> ApiException.notFound("Asset allocation not found"));
        asset.setStatus(AssetAllocationStatus.ACKNOWLEDGED);
        asset.setAcknowledgedAt(Instant.now());
        AssetAllocationReference saved = assetAllocationRepository.save(asset);
        onboardingService.syncWorkflowTasks(saved.getOnboarding());
        return toAssetDto(saved);
    }

    @Transactional
    public OnboardingTaskResponse updateMyTaskStatus(UUID taskId, OnboardingTaskStatus status, UserPrincipal principal) {
        OnboardingTask task = onboardingTaskRepository.findById(taskId)
                .filter(t -> isOnboardingOwner(t.getOnboarding(), principal.getId()))
                .orElseThrow(() -> ApiException.notFound("Onboarding task not found"));
        OnboardingRecord rec = task.getOnboarding();
        if (status == OnboardingTaskStatus.IN_PROGRESS || status == OnboardingTaskStatus.COMPLETED) {
            boolean accountActive = rec != null && ("ACTIVE".equalsIgnoreCase(rec.getAccountStatus())
                    || rec.getActivationStatus() == EmployeeActivationStatus.ACTIVATED);
            if (!accountActive) {
                throw ApiException.badRequest("Employee official email and portal must be activated before performing onboarding tasks");
            }
        }
        if (task.getAssignedDepartment() != OnboardingDepartment.EMPLOYEE
                && !principal.getId().equals(task.getAssignedToUser() != null ? task.getAssignedToUser().getId() : null)) {
            throw ApiException.forbidden("You can only update self-service tasks assigned to you");
        }
        if ((status == OnboardingTaskStatus.IN_PROGRESS || status == OnboardingTaskStatus.COMPLETED)
                && "SEQUENTIAL".equalsIgnoreCase(task.getExecutionMode())
                && task.getDependsOnTask() != null
                && task.getDependsOnTask().getStatus() != OnboardingTaskStatus.COMPLETED) {
            throw ApiException.badRequest("Sequential prerequisite task '" + task.getDependsOnTask().getTitle() + "' must be completed first");
        }
        if (status == OnboardingTaskStatus.COMPLETED && (task.isApprovalRequired() || task.isRequiresManagerApproval()) && task.getApprovedAt() == null && !Boolean.TRUE.equals(task.getManagerApproved())) {
            throw ApiException.badRequest("This task requires HR/manager approval");
        }
        task.setStatus(status);
        task.setCompletedAt(status == OnboardingTaskStatus.COMPLETED ? Instant.now() : null);
        OnboardingTask saved = onboardingTaskRepository.save(task);
        onboardingService.recalculateRecordStatus(saved.getOnboarding(), saved.getCompany().getId());
        return onboardingService.toTaskResponse(saved);
    }

    @Transactional
    public OrientationSessionDto submitMyOrientationFeedback(UUID sessionId, String feedback, Integer rating, UserPrincipal principal) {
        OrientationSession session = orientationSessionRepository.findById(sessionId)
                .filter(s -> isOnboardingOwner(s.getOnboarding(), principal.getId()))
                .orElseThrow(() -> ApiException.notFound("Orientation session not found"));
        session.setFeedback(feedback);
        session.setFeedbackRating(rating);
        return toOrientSessionDto(orientationSessionRepository.save(session));
    }

    @Transactional
    public TrainingAssignmentDto completeMyTraining(UUID trainingId, UserPrincipal principal) {
        TrainingAssignment tr = trainingAssignmentRepository.findById(trainingId)
                .filter(t -> isOnboardingOwner(t.getOnboarding(), principal.getId()))
                .orElseThrow(() -> ApiException.notFound("Training assignment not found"));
        tr.setStatus("COMPLETED");
        tr.setCompletedAt(Instant.now());
        TrainingAssignment saved = trainingAssignmentRepository.save(tr);
        onboardingService.recalculateRecordStatus(saved.getOnboarding(), saved.getCompany().getId());
        return toTrainingDto(saved);
    }

    // =========================================================================
    // Reporting Manager Team & Approvals
    // =========================================================================

    @Transactional(readOnly = true)
    public List<ManagerTeamMemberDto> getManagerTeam(UserPrincipal principal) {
        UUID companyId = TenantContext.requireCompanyId();
        List<CompanyMembership> reports = membershipRepository.findAllByCompanyIdAndReportingManagerId(companyId, principal.getId());
        List<OnboardingRecord> managerOnboardings = onboardingRecordRepository.findAllByCompanyIdAndReportingManagerIdOrderByCreatedAtDesc(companyId, principal.getId());

        Map<UUID, OnboardingRecord> onboardingByUserId = new HashMap<>();
        for (OnboardingRecord rec : managerOnboardings) {
            if (rec.getEmployeeUser() != null) {
                onboardingByUserId.putIfAbsent(rec.getEmployeeUser().getId(), rec);
            }
            onboardingByUserId.putIfAbsent(rec.getCandidateUser().getId(), rec);
        }

        List<ManagerTeamMemberDto> result = new ArrayList<>();
        for (CompanyMembership m : reports) {
            if (m.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(m.getEmploymentStatus())) {
                continue;
            }
            OnboardingRecord rec = onboardingByUserId.get(m.getUser().getId());
            if (rec == null && m.getSourceCandidateUser() != null) {
                rec = onboardingByUserId.get(m.getSourceCandidateUser().getId());
            }
            List<OnboardingTask> tasks = rec != null
                    ? onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(rec.getId(), companyId)
                    : List.of();
            long completedCount = tasks.stream().filter(t -> t.getStatus() == OnboardingTaskStatus.COMPLETED).count();
            long pendingCount = tasks.size() - completedCount;
            long pendingApprovals = tasks.stream()
                    .filter(t -> (t.isRequiresManagerApproval() || t.isApprovalRequired()) && !Boolean.TRUE.equals(t.getManagerApproved()) && t.getApprovedAt() == null)
                    .count();
            int pct = rec != null
                    ? onboardingProgressCalculator.calculate(rec).getCompletionPercentage()
                    : 0;

            result.add(ManagerTeamMemberDto.builder()
                    .membershipId(m.getId())
                    .employeeUserId(m.getUser().getId())
                    .employeeId(m.getEmployeeId())
                    .fullName(m.getUser().getFullName())
                    .officialEmail(m.getUser().getEmail())
                    .designation(m.getDesignation())
                    .departmentName(m.getDepartment() != null ? m.getDepartment().getName() : null)
                    .joiningDate(m.getJoiningDate())
                    .accountActivationStatus(m.getAccountActivationStatus())
                    .employmentStatus(m.getEmploymentStatus())
                    .onboardingId(rec != null ? rec.getId() : null)
                    .onboardingStatus(rec != null ? rec.getStatus() : null)
                    .completionPercentage(pct)
                    .pendingTasksCount(pendingCount)
                    .completedTasksCount(completedCount)
                    .pendingApprovalsCount(pendingApprovals)
                    .build());
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<OnboardingTaskResponse> getManagerApprovals(UserPrincipal principal) {
        UUID companyId = TenantContext.requireCompanyId();
        List<OnboardingRecord> teamOnboardings = onboardingRecordRepository
                .findAllByCompanyIdAndReportingManagerIdOrderByCreatedAtDesc(companyId, principal.getId());
        List<OnboardingTaskResponse> approvals = new ArrayList<>();
        for (OnboardingRecord rec : teamOnboardings) {
            List<OnboardingTask> tasks = onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(rec.getId(), companyId);
            for (OnboardingTask t : tasks) {
                if (t.isRequiresManagerApproval() || t.isApprovalRequired()) {
                    approvals.add(onboardingService.toTaskResponse(t));
                }
            }
        }
        return approvals;
    }

    @Transactional
    public OnboardingTaskResponse decideManagerApproval(UUID taskId, boolean approved, String notes, UserPrincipal principal) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTask task = onboardingTaskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding task not found"));
        OnboardingRecord rec = task.getOnboarding();
        if (rec.getReportingManager() == null || !rec.getReportingManager().getId().equals(principal.getId())) {
            throw ApiException.forbidden("You can only approve onboarding tasks for your direct reports");
        }
        User manager = userRepository.findById(principal.getId()).orElse(null);
        Instant now = Instant.now();
        task.setManagerApproved(approved);
        task.setManagerApprovedBy(manager);
        task.setManagerApprovedAt(now);
        task.setManagerApprovalNotes(notes);
        if (approved) {
            task.setApprovedBy(manager);
            task.setApprovedAt(now);
            task.setStatus(OnboardingTaskStatus.COMPLETED);
            task.setCompletedAt(now);
        } else {
            task.setStatus(OnboardingTaskStatus.PENDING);
            task.setCompletedAt(null);
        }
        OnboardingTask saved = onboardingTaskRepository.save(task);
        onboardingService.recalculateRecordStatus(rec, companyId);
        onboardingService.logActivity(rec.getCompany(), rec, principal.getId(), principal.getEmail(),
                approved ? "MANAGER_TASK_APPROVED" : "MANAGER_TASK_REJECTED",
                "ONBOARDING_TASK", saved.getId().toString(),
                "Manager " + (approved ? "approved" : "rejected") + " task: " + saved.getTitle());
        return onboardingService.toTaskResponse(saved);
    }

    @Transactional
    public void markNotificationRead(UUID notificationId, UserPrincipal principal) {
        OnboardingNotification n = notificationRepository.findByIdAndRecipientUserId(notificationId, principal.getId())
                .orElseThrow(() -> ApiException.notFound("Notification not found"));
        n.setRead(true);
        n.setReadAt(Instant.now());
        notificationRepository.save(n);
    }

    // =========================================================================
    // Private Helpers
    // =========================================================================

    private OnboardingDocumentDto saveUploadedDocument(OnboardingRecord record, UUID documentId, String category, String documentName, MultipartFile file, UserPrincipal actor) {
        validateFile(file);
        User uploader = userRepository.findById(actor.getId()).orElse(null);

        OnboardingDocument doc;
        if (documentId != null) {
            doc = documentRepository.findByIdAndCompanyId(documentId, record.getCompany().getId())
                    .orElseThrow(() -> ApiException.notFound("Document placeholder not found"));
            doc.setVersionNumber(doc.getVersionNumber() + 1);
        } else {
            doc = OnboardingDocument.builder()
                    .onboarding(record)
                    .company(record.getCompany())
                    .category(category != null && !category.isBlank() ? category.trim().toUpperCase(Locale.ROOT) : "OTHER")
                    .documentName(documentName != null && !documentName.isBlank() ? documentName.trim() : file.getOriginalFilename())
                    .versionNumber(1)
                    .build();
        }

        try {
            doc.setFileData(file.getBytes());
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read uploaded file");
        }
        doc.setFileName(file.getOriginalFilename());
        doc.setContentType(file.getContentType() != null ? file.getContentType() : "application/octet-stream");
        doc.setFileSizeBytes(file.getSize());
        doc.setStatus(OnboardingDocumentStatus.UPLOADED);
        doc.setRejectionReason(null);
        doc.setUploadedBy(uploader);
        doc.setUploadedAt(Instant.now());

        OnboardingDocument saved = documentRepository.save(doc);
        verificationRepository.save(DocumentVerification.builder()
                .document(saved)
                .company(saved.getCompany())
                .action("UPLOADED")
                .remarks("Uploaded v" + saved.getVersionNumber() + ": " + saved.getFileName())
                .actedBy(uploader)
                .actedAt(Instant.now())
                .build());

        onboardingService.logActivity(saved.getCompany(), record, actor.getId(), actor.getEmail(),
                "DOCUMENT_UPLOADED", "ONBOARDING_DOCUMENT", saved.getId().toString(),
                "Uploaded " + saved.getDocumentName() + " (" + saved.getFileName() + ")");
        onboardingService.syncWorkflowTasks(record);
        return toDocDto(saved);
    }

    private void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Please select a file to upload");
        }
        if (file.getSize() > MAX_DOC_SIZE_BYTES) {
            throw ApiException.badRequest("File size must not exceed 10 MB");
        }
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase(Locale.ROOT) : "";
        boolean ok = ALLOWED_DOC_EXTENSIONS.stream().anyMatch(name::endsWith);
        if (!ok) {
            throw ApiException.badRequest("Unsupported file type. Allowed: PDF, PNG, JPG, JPEG, DOC, DOCX");
        }
    }

    private void applyPayrollUpdate(PayrollOnboardingDetails p, UpdatePayrollRequest r) {
        if (r.getBankName() != null) p.setBankName(r.getBankName().trim());
        if (r.getAccountHolderName() != null) p.setAccountHolderName(r.getAccountHolderName().trim());
        if (r.getAccountNumber() != null && !r.getAccountNumber().isBlank()) {
            String raw = r.getAccountNumber().trim();
            if (r.getConfirmAccountNumber() != null && !r.getConfirmAccountNumber().isBlank()
                    && !raw.equals(r.getConfirmAccountNumber().trim())) {
                throw ApiException.badRequest("Account Number and Confirm Account Number must match");
            }
            String last4 = raw.length() > 4 ? raw.substring(raw.length() - 4) : raw;
            p.setAccountNumberMasked("****" + last4);
            p.setAccountNumberEncrypted(BankEncryptionUtil.encrypt(raw, bankEncryptionSecret));
        }
        if (r.getIfscOrRoutingCode() != null) p.setIfscOrRoutingCode(r.getIfscOrRoutingCode().trim().toUpperCase(Locale.ROOT));
        if (r.getBranchName() != null) p.setBranchName(r.getBranchName().trim());
        if (r.getPanNumber() != null) p.setPanNumber(r.getPanNumber().trim().toUpperCase(Locale.ROOT));
        if (r.getPfUanNumber() != null) p.setPfUanNumber(r.getPfUanNumber().trim());
        if (r.getTaxRegime() != null) p.setTaxRegime(r.getTaxRegime().trim());
        if (r.getTaxDeclarations() != null) p.setTaxDeclarations(r.getTaxDeclarations());
        if (r.getSalaryStructureConfirmed() != null) p.setSalaryStructureConfirmed(r.getSalaryStructureConfirmed());
    }

    private FilePayload buildSignatureDownloadPayload(AgreementSignature sig) {
        if (sig.getSignedFileData() != null && sig.getSignedFileData().length > 0) {
            return new FilePayload(sig.getSignedFileData(),
                    sig.getSignedFileName() != null ? sig.getSignedFileName() : "signed_agreement.txt",
                    "text/plain");
        }
        if (sig.getAgreement().getFileData() != null && sig.getAgreement().getFileData().length > 0) {
            return new FilePayload(sig.getAgreement().getFileData(),
                    sig.getAgreement().getFileName() != null ? sig.getAgreement().getFileName() : "agreement.pdf",
                    sig.getAgreement().getContentType() != null ? sig.getAgreement().getContentType() : "application/octet-stream");
        }
        String text = (sig.getAgreement().getTitle() + "\n\n" + Optional.ofNullable(sig.getAgreement().getContentText()).orElse(""));
        return new FilePayload(text.getBytes(StandardCharsets.UTF_8), "agreement.txt", "text/plain");
    }

    private DocumentConfigDto toDocConfigDto(OnboardingDocumentConfig c) {
        return DocumentConfigDto.builder()
                .id(c.getId()).category(c.getCategory()).documentName(c.getDocumentName())
                .description(c.getDescription()).mandatory(c.isMandatory())
                .verificationRequired(c.isVerificationRequired()).active(c.isActive())
                .stageId(c.getStage() != null ? c.getStage().getId() : null)
                .stageCode(c.getStageCode())
                .stageName(c.getStage() != null ? c.getStage().getName() : null)
                .uploadedByRole(c.getUploadedByRole())
                .sortOrder(c.getSortOrder())
                .templateId(c.getTemplate() != null ? c.getTemplate().getId() : null)
                .build();
    }

    private OnboardingDocumentDto toDocDto(OnboardingDocumentRepository.MetadataView d) {
        return OnboardingDocumentDto.builder()
                .id(d.getId()).onboardingId(d.getOnboardingId())
                .candidateName(d.getCandidateName())
                .configId(d.getConfigId())
                .category(d.getCategory()).documentName(d.getDocumentName())
                .fileName(d.getFileName()).contentType(d.getContentType()).fileSizeBytes(d.getFileSizeBytes())
                .hasFile(d.isHasFile())
                .status(d.getStatus()).rejectionReason(d.getRejectionReason())
                .uploadedBy(d.getUploadedBy())
                .uploadedByName(d.getUploadedByName())
                .uploadedAt(d.getUploadedAt())
                .verifiedBy(d.getVerifiedBy())
                .verifiedByName(d.getVerifiedByName())
                .verifiedAt(d.getVerifiedAt()).versionNumber(d.getVersionNumber())
                .stageId(d.getStageId())
                .stageCode(d.getStageCode())
                .stageName(d.getStageName())
                .remarks(d.getRemarks())
                .build();
    }

    private OnboardingDocumentDto toDocDto(OnboardingDocument d) {
        return OnboardingDocumentDto.builder()
                .id(d.getId()).onboardingId(d.getOnboarding().getId())
                .candidateName(d.getOnboarding().getCandidateUser().getFullName())
                .configId(d.getConfig() != null ? d.getConfig().getId() : null)
                .category(d.getCategory()).documentName(d.getDocumentName())
                .fileName(d.getFileName()).contentType(d.getContentType()).fileSizeBytes(d.getFileSizeBytes())
                .hasFile(d.getFileData() != null && d.getFileData().length > 0)
                .status(d.getStatus()).rejectionReason(d.getRejectionReason())
                .uploadedBy(d.getUploadedBy() != null ? d.getUploadedBy().getId() : null)
                .uploadedByName(d.getUploadedBy() != null ? d.getUploadedBy().getFullName() : null)
                .uploadedAt(d.getUploadedAt())
                .verifiedBy(d.getVerifiedBy() != null ? d.getVerifiedBy().getId() : null)
                .verifiedByName(d.getVerifiedBy() != null ? d.getVerifiedBy().getFullName() : null)
                .verifiedAt(d.getVerifiedAt()).versionNumber(d.getVersionNumber())
                .stageId(d.getStage() != null ? d.getStage().getId() : null)
                .stageCode(d.getStageCode())
                .stageName(d.getStage() != null ? d.getStage().getName() : null)
                .remarks(d.getRemarks())
                .build();
    }

    private AgreementDto toAgreementDto(AgreementRepository.MetadataView a) {
        return AgreementDto.builder()
                .id(a.getId()).title(a.getTitle()).agreementType(a.getAgreementType())
                .version(a.getVersion()).contentText(a.getContentText()).fileName(a.getFileName())
                .hasFile(a.isHasFile())
                .mandatory(a.isMandatory()).active(a.isActive()).expiryDays(a.getExpiryDays())
                .createdAt(a.getCreatedAt()).build();
    }

    private AgreementDto toAgreementDto(Agreement a) {
        return AgreementDto.builder()
                .id(a.getId()).title(a.getTitle()).agreementType(a.getAgreementType())
                .version(a.getVersion()).contentText(a.getContentText()).fileName(a.getFileName())
                .hasFile(a.getFileData() != null && a.getFileData().length > 0)
                .mandatory(a.isMandatory()).active(a.isActive()).expiryDays(a.getExpiryDays())
                .createdAt(a.getCreatedAt()).build();
    }

    private AgreementSignatureDto toSignatureDto(AgreementSignatureRepository.MetadataView s) {
        return AgreementSignatureDto.builder()
                .id(s.getId()).onboardingId(s.getOnboardingId())
                .candidateName(s.getCandidateName())
                .agreementId(s.getAgreementId()).agreementTitle(s.getAgreementTitle())
                .agreementType(s.getAgreementType()).agreementVersion(s.getAgreementVersion())
                .agreementContentText(s.getAgreementContentText())
                .status(s.getStatus()).providerName(s.getProviderName())
                .externalEnvelopeId(s.getExternalEnvelopeId()).providerStatus(s.getProviderStatus())
                .signedByName(s.getSignedByName())
                .signedAt(s.getSignedAt()).expiresAt(s.getExpiresAt())
                .signedFileName(s.getSignedFileName())
                .hasSignedFile(s.isHasSignedFile())
                .versionNumber(s.getVersionNumber()).build();
    }

    private AgreementSignatureDto toSignatureDto(AgreementSignature s) {
        return AgreementSignatureDto.builder()
                .id(s.getId()).onboardingId(s.getOnboarding().getId())
                .candidateName(s.getOnboarding().getCandidateUser().getFullName())
                .agreementId(s.getAgreement().getId()).agreementTitle(s.getAgreement().getTitle())
                .agreementType(s.getAgreement().getAgreementType()).agreementVersion(s.getAgreement().getVersion())
                .agreementContentText(s.getAgreement().getContentText())
                .status(s.getStatus()).providerName(s.getProviderName())
                .externalEnvelopeId(s.getExternalEnvelopeId()).providerStatus(s.getProviderStatus())
                .signedByName(s.getSignedByUser() != null ? s.getSignedByUser().getFullName() : null)
                .signedAt(s.getSignedAt()).expiresAt(s.getExpiresAt())
                .signedFileName(s.getSignedFileName())
                .hasSignedFile(s.getSignedFileData() != null && s.getSignedFileData().length > 0)
                .versionNumber(s.getVersionNumber()).build();
    }

    private ITProvisioningDto toITDto(ITProvisioning it) {
        return ITProvisioningDto.builder()
                .id(it.getId()).onboardingId(it.getOnboarding().getId())
                .candidateName(it.getOnboarding().getCandidateUser().getFullName())
                .corporateEmail(it.getCorporateEmail()).emailStatus(it.getEmailStatus())
                .ssoAccountId(it.getSsoAccountId()).ssoStatus(it.getSsoStatus())
                .applicationAccess(it.getApplicationAccess()).idCardNumber(it.getIdCardNumber())
                .idCardStatus(it.getIdCardStatus()).softwareLicenses(it.getSoftwareLicenses())
                .notes(it.getNotes())
                .provisionedByName(it.getProvisionedBy() != null ? it.getProvisionedBy().getFullName() : null)
                .provisionedAt(it.getProvisionedAt()).build();
    }

    private AssetAllocationDto toAssetDto(AssetAllocationReference a) {
        AssetAllocation alloc = a.getAssetAllocation();
        Asset invAsset = alloc != null ? alloc.getAsset() : null;
        OnboardingRecord rec = a.getOnboarding();
        return AssetAllocationDto.builder()
                .id(a.getId()).onboardingId(rec.getId())
                .candidateName(rec.getCandidateUser().getFullName())
                .employeeIdCode(rec.getEmployeeIdCode())
                .departmentName(rec.getDepartment() != null ? rec.getDepartment().getName() : null)
                .assetType(a.getAssetType()).assetTag(a.getAssetTag()).assetName(a.getAssetName())
                .assetBrand(invAsset != null ? invAsset.getBrand() : null)
                .assetModel(invAsset != null ? invAsset.getModel() : null)
                .externalAssetId(a.getExternalAssetId())
                .assetAllocationId(alloc != null ? alloc.getId() : null)
                .serialNumber(a.getSerialNumber())
                .status(a.getStatus())
                .assetInventoryStatus(invAsset != null ? invAsset.getStatus().name() : null)
                .allocatedByName(a.getAllocatedBy() != null ? a.getAllocatedBy().getFullName() : null)
                .allocatedAt(a.getAllocatedAt())
                .allocationDate(alloc != null ? alloc.getAllocationDate() : null)
                .expectedReturnDate(alloc != null ? alloc.getExpectedReturnDate() : null)
                .returnDate(alloc != null ? alloc.getActualReturnDate() : null)
                .acknowledgedAt(a.getAcknowledgedAt())
                .notes(a.getNotes()).build();
    }

    private void recordBankHistory(PayrollOnboardingDetails p, String action, String status, User actor, String remarks) {
        bankVerificationHistoryRepository.save(BankVerificationHistory.builder()
                .company(p.getCompany())
                .onboarding(p.getOnboarding())
                .payrollDetails(p)
                .action(action)
                .status(status)
                .bankName(p.getBankName())
                .accountHolderName(p.getAccountHolderName())
                .accountNumberMasked(p.getAccountNumberMasked())
                .ifscOrRoutingCode(p.getIfscOrRoutingCode())
                .branchName(p.getBranchName())
                .actorUser(actor)
                .remarks(remarks)
                .build());
    }

    private void notifyEmployeeBankEvent(OnboardingRecord rec, String title, String message) {
        User recipient = rec.getEmployeeUser() != null ? rec.getEmployeeUser() : rec.getCandidateUser();
        if (recipient == null) return;
        notificationRepository.save(OnboardingNotification.builder()
                .company(rec.getCompany())
                .onboarding(rec)
                .recipientUser(recipient)
                .title(title)
                .message(message)
                .notificationType("BANK_VERIFICATION")
                .read(false)
                .build());
    }

    private BankChangeRequestDto toBankChangeDto(BankChangeRequest r) {
        return BankChangeRequestDto.builder()
                .id(r.getId())
                .onboardingId(r.getOnboarding().getId())
                .requestedByName(r.getRequestedBy() != null ? r.getRequestedBy().getFullName() : null)
                .reason(r.getReason())
                .status(r.getStatus())
                .reviewedByName(r.getReviewedBy() != null ? r.getReviewedBy().getFullName() : null)
                .reviewedAt(r.getReviewedAt())
                .reviewRemarks(r.getReviewRemarks())
                .createdAt(r.getCreatedAt())
                .build();
    }

    private BankVerificationHistoryDto toBankHistoryDto(BankVerificationHistory h) {
        return BankVerificationHistoryDto.builder()
                .id(h.getId())
                .onboardingId(h.getOnboarding().getId())
                .action(h.getAction())
                .status(h.getStatus())
                .bankName(h.getBankName())
                .accountHolderName(h.getAccountHolderName())
                .accountNumberMasked(h.getAccountNumberMasked())
                .ifscOrRoutingCode(h.getIfscOrRoutingCode())
                .branchName(h.getBranchName())
                .actorName(h.getActorUser() != null ? h.getActorUser().getFullName() : null)
                .remarks(h.getRemarks())
                .createdAt(h.getCreatedAt())
                .build();
    }

    private PayrollOnboardingDto toPayrollDto(PayrollOnboardingDetails p) {
        boolean hasApprovedChange = bankChangeRequestRepository
                .findTopByOnboardingIdAndStatusOrderByCreatedAtDesc(p.getOnboarding().getId(), "APPROVED")
                .isPresent();
        return toPayrollDto(p, hasApprovedChange);
    }

    private PayrollOnboardingDto toPayrollDto(PayrollOnboardingDetails p, boolean hasApprovedChange) {
        boolean isVerified = p.getStatus() == PayrollSetupStatus.VERIFIED || p.getStatus() == PayrollSetupStatus.APPROVED;
        boolean isPendingReview = p.getStatus() == PayrollSetupStatus.SUBMITTED || p.getStatus() == PayrollSetupStatus.AWAITING_REVERIFICATION;
        boolean lockedForEmployee = isPendingReview || (isVerified && !hasApprovedChange);
        boolean canEmployeeEdit = !lockedForEmployee;
        return PayrollOnboardingDto.builder()
                .id(p.getId()).onboardingId(p.getOnboarding().getId())
                .candidateName(p.getOnboarding().getCandidateUser().getFullName())
                .offeredCtc(p.getOfferedCtc()).bankName(p.getBankName())
                .accountHolderName(p.getAccountHolderName()).accountNumberMasked(p.getAccountNumberMasked())
                .ifscOrRoutingCode(p.getIfscOrRoutingCode()).branchName(p.getBranchName())
                .changeRequestStatus(p.getChangeRequestStatus())
                .lockedForEmployee(lockedForEmployee).canEmployeeEdit(canEmployeeEdit)
                .panNumber(p.getPanNumber())
                .pfUanNumber(p.getPfUanNumber()).taxRegime(p.getTaxRegime())
                .taxDeclarations(p.getTaxDeclarations()).salaryStructureConfirmed(p.isSalaryStructureConfirmed())
                .status(p.getStatus()).rejectionReason(p.getRejectionReason())
                .verifiedByName(p.getVerifiedBy() != null ? p.getVerifiedBy().getFullName() : null)
                .verifiedAt(p.getVerifiedAt()).build();
    }

    private OrientationTemplateDto toOrientTplDto(OrientationTemplate t) {
        return OrientationTemplateDto.builder()
                .id(t.getId()).name(t.getName()).description(t.getDescription())
                .defaultDurationMinutes(t.getDefaultDurationMinutes()).agenda(t.getAgenda())
                .materialsInfo(t.getMaterialsInfo()).active(t.isActive()).build();
    }

    private OrientationSessionDto toOrientSessionDto(OrientationSession s) {
        return OrientationSessionDto.builder()
                .id(s.getId()).onboardingId(s.getOnboarding().getId())
                .candidateName(s.getOnboarding().getCandidateUser().getFullName())
                .templateId(s.getTemplate() != null ? s.getTemplate().getId() : null)
                .sessionType(s.getSessionType()).title(s.getTitle()).description(s.getDescription())
                .coordinatorUserId(s.getCoordinatorUser() != null ? s.getCoordinatorUser().getId() : null)
                .coordinatorName(s.getCoordinatorUser() != null ? s.getCoordinatorUser().getFullName() : null)
                .scheduledAt(s.getScheduledAt()).durationMinutes(s.getDurationMinutes())
                .meetingLink(s.getMeetingLink()).location(s.getLocation()).materialsUrl(s.getMaterialsUrl())
                .status(s.getStatus()).attendanceStatus(s.getAttendanceStatus())
                .feedback(s.getFeedback()).feedbackRating(s.getFeedbackRating()).build();
    }

    private TrainingAssignmentDto toTrainingDto(TrainingAssignment t) {
        return TrainingAssignmentDto.builder()
                .id(t.getId()).onboardingId(t.getOnboarding().getId())
                .candidateName(t.getOnboarding().getCandidateUser().getFullName())
                .title(t.getTitle()).description(t.getDescription()).materialUrl(t.getMaterialUrl())
                .dueDate(t.getDueDate()).status(t.getStatus()).completedAt(t.getCompletedAt()).build();
    }

    private EmployeeOnboardingProfileDto toEmpProfileDto(EmployeeOnboardingProfile p) {
        return EmployeeOnboardingProfileDto.builder()
                .id(p.getId()).onboardingId(p.getOnboarding().getId())
                .phone(p.getPhone()).personalEmail(p.getPersonalEmail()).dateOfBirth(p.getDateOfBirth())
                .address(p.getAddress()).emergencyContactName(p.getEmergencyContactName())
                .emergencyContactPhone(p.getEmergencyContactPhone()).bloodGroup(p.getBloodGroup()).build();
    }

    private OnboardingNotificationDto toNotifDto(OnboardingNotification n) {
        return OnboardingNotificationDto.builder()
                .id(n.getId()).onboardingId(n.getOnboarding() != null ? n.getOnboarding().getId() : null)
                .title(n.getTitle()).message(n.getMessage()).notificationType(n.getNotificationType())
                .read(n.isRead()).createdAt(n.getCreatedAt()).build();
    }
}
