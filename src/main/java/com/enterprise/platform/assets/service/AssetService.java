package com.enterprise.platform.assets.service;

import com.enterprise.platform.assets.dto.AssetDtos.*;
import com.enterprise.platform.assets.model.*;
import com.enterprise.platform.assets.model.AssetEnums.*;
import com.enterprise.platform.assets.repo.*;
import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.HiringService;
import com.enterprise.platform.onboarding.AssetAllocationReferenceRepository;
import com.enterprise.platform.onboarding.AssetAllocationStatus;
import com.enterprise.platform.onboarding.OnboardingRecord;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class AssetService {

    private final AssetRepository assetRepository;
    private final AssetCategoryRepository categoryRepository;
    private final AssetAllocationRepository allocationRepository;
    private final AssetMaintenanceRepository maintenanceRepository;
    private final AssetHistoryRepository historyRepository;
    private final AssetAllocationReferenceRepository onboardingAssetReferenceRepository;
    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public AssetDashboardDto getDashboard() {
        UUID companyId = TenantContext.requireCompanyId();
        List<Asset> assets = assetRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);

        long total = assets.size();
        long reserved = assets.stream().filter(a -> a.getStatus() == AssetStatus.RESERVED).count();
        long allocated = assets.stream().filter(a -> a.getStatus() == AssetStatus.ALLOCATED).count();
        long available = assets.stream().filter(a -> a.getStatus() == AssetStatus.AVAILABLE).count();
        long maintenance = assets.stream().filter(a -> a.getStatus() == AssetStatus.UNDER_MAINTENANCE).count();
        long damaged = assets.stream().filter(a -> a.getStatus() == AssetStatus.DAMAGED).count();
        long missing = assets.stream().filter(a -> a.getStatus() == AssetStatus.MISSING).count();
        long retired = assets.stream().filter(a -> a.getStatus() == AssetStatus.RETIRED).count();

        Map<String, List<Asset>> byCat = new LinkedHashMap<>();
        for (Asset a : assets) {
            byCat.computeIfAbsent(a.getCategory(), k -> new ArrayList<>()).add(a);
        }

        List<CategoryAvailabilityDto> breakdown = byCat.entrySet().stream()
                .map(e -> {
                    List<Asset> list = e.getValue();
                    return CategoryAvailabilityDto.builder()
                            .category(e.getKey())
                            .total(list.size())
                            .reserved(list.stream().filter(a -> a.getStatus() == AssetStatus.RESERVED).count())
                            .allocated(list.stream().filter(a -> a.getStatus() == AssetStatus.ALLOCATED).count())
                            .available(list.stream().filter(a -> a.getStatus() == AssetStatus.AVAILABLE).count())
                            .maintenance(list.stream().filter(a -> a.getStatus() == AssetStatus.UNDER_MAINTENANCE).count())
                            .damaged(list.stream().filter(a -> a.getStatus() == AssetStatus.DAMAGED).count())
                            .missing(list.stream().filter(a -> a.getStatus() == AssetStatus.MISSING).count())
                            .retired(list.stream().filter(a -> a.getStatus() == AssetStatus.RETIRED).count())
                            .build();
                })
                .sorted(Comparator.comparing(CategoryAvailabilityDto::getCategory))
                .toList();

        return AssetDashboardDto.builder()
                .totalAssets(total)
                .reservedAssets(reserved)
                .allocatedAssets(allocated)
                .availableAssets(available)
                .underMaintenanceAssets(maintenance)
                .damagedAssets(damaged)
                .missingAssets(missing)
                .retiredAssets(retired)
                .categoryBreakdown(breakdown)
                .build();
    }

    @Transactional(readOnly = true)
    public List<AssetDto> listAssets(String search, String category, AssetCondition condition, AssetStatus status) {
        UUID companyId = TenantContext.requireCompanyId();
        String q = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        return assetRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(a -> category == null || category.isBlank() || category.equalsIgnoreCase(a.getCategory()))
                .filter(a -> condition == null || a.getCondition() == condition)
                .filter(a -> status == null || a.getStatus() == status)
                .filter(a -> q.isEmpty() || matchesSearch(a, q))
                .map(this::toAssetDto)
                .toList();
    }

    private boolean matchesSearch(Asset a, String q) {
        return (a.getAssetCode() != null && a.getAssetCode().toLowerCase(Locale.ROOT).contains(q))
                || (a.getName() != null && a.getName().toLowerCase(Locale.ROOT).contains(q))
                || (a.getBrand() != null && a.getBrand().toLowerCase(Locale.ROOT).contains(q))
                || (a.getModel() != null && a.getModel().toLowerCase(Locale.ROOT).contains(q))
                || (a.getSerialNumber() != null && a.getSerialNumber().toLowerCase(Locale.ROOT).contains(q))
                || (a.getVendor() != null && a.getVendor().toLowerCase(Locale.ROOT).contains(q));
    }

    @Transactional(readOnly = true)
    public AssetDto getAsset(UUID assetId) {
        UUID companyId = TenantContext.requireCompanyId();
        Asset asset = assetRepository.findByIdAndCompanyId(assetId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        return toAssetDto(asset);
    }

    @Transactional
    public AssetDto createAsset(SaveAssetRequest req, MultipartFile invoice, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User creator = userRepository.findById(actor.getId()).orElse(null);

        long nextSeq = assetRepository.countByCompanyId(companyId) + 1;
        String code = String.format("AST-%04d", nextSeq);
        while (assetRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .anyMatch(a -> code.equalsIgnoreCase(a.getAssetCode()))) {
            nextSeq++;
            break;
        }
        String finalCode = String.format("AST-%04d", nextSeq);

        byte[] invoiceBytes = null;
        String invoiceName = null;
        String invoiceMime = null;
        if (invoice != null && !invoice.isEmpty()) {
            HiringService.validateDocumentFile(invoice);
            try {
                invoiceBytes = invoice.getBytes();
            } catch (IOException e) {
                throw ApiException.badRequest("Failed to read invoice file");
            }
            invoiceName = invoice.getOriginalFilename() != null ? invoice.getOriginalFilename().trim() : "invoice.pdf";
            invoiceMime = HiringService.resolveContentType(invoiceName, invoice.getContentType());
        }

        Asset saved = assetRepository.save(Asset.builder()
                .company(company)
                .assetCode(finalCode)
                .name(req.getName().trim())
                .category(req.getCategory())
                .brand(req.getBrand())
                .model(req.getModel())
                .serialNumber(req.getSerialNumber())
                .purchaseDate(req.getPurchaseDate())
                .purchaseCost(req.getPurchaseCost() != null ? req.getPurchaseCost() : BigDecimal.ZERO)
                .warrantyExpiryDate(req.getWarrantyExpiryDate())
                .vendor(req.getVendor())
                .condition(req.getCondition() != null ? req.getCondition() : AssetCondition.GOOD)
                .status(req.getStatus() != null ? req.getStatus() : AssetStatus.AVAILABLE)
                .description(req.getDescription())
                .invoiceFilename(invoiceName)
                .invoiceContentType(invoiceMime)
                .invoiceData(invoiceBytes)
                .createdBy(creator)
                .build());

        recordHistory(saved, null, creator, "ASSET_CREATED", "Added asset " + saved.getAssetCode() + " (" + saved.getName() + ")");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ASSET_CREATED", "ASSET", saved.getId().toString(),
                "Created asset " + saved.getAssetCode() + ": " + saved.getName(), null);
        return toAssetDto(saved);
    }

    @Transactional
    public AssetDto updateAsset(UUID assetId, SaveAssetRequest req, MultipartFile invoice, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Asset asset = assetRepository.findByIdAndCompanyId(assetId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        asset.setName(req.getName().trim());
        asset.setCategory(req.getCategory());
        asset.setBrand(req.getBrand());
        asset.setModel(req.getModel());
        asset.setSerialNumber(req.getSerialNumber());
        asset.setPurchaseDate(req.getPurchaseDate());
        if (req.getPurchaseCost() != null) asset.setPurchaseCost(req.getPurchaseCost());
        asset.setWarrantyExpiryDate(req.getWarrantyExpiryDate());
        asset.setVendor(req.getVendor());
        if (req.getCondition() != null) asset.setCondition(req.getCondition());
        if (req.getStatus() != null) {
            if (req.getStatus() != AssetStatus.ALLOCATED && req.getStatus() != AssetStatus.RESERVED
                    && allocationRepository.existsByAssetIdAndStatusIn(assetId, List.of(AllocationStatus.ACTIVE, AllocationStatus.RESERVED))) {
                throw ApiException.badRequest("Return or transfer the active allocation before changing asset status");
            }
            asset.setStatus(req.getStatus());
        }
        asset.setDescription(req.getDescription());

        if (invoice != null && !invoice.isEmpty()) {
            HiringService.validateDocumentFile(invoice);
            try {
                asset.setInvoiceData(invoice.getBytes());
            } catch (IOException e) {
                throw ApiException.badRequest("Failed to read invoice file");
            }
            String invoiceName = invoice.getOriginalFilename() != null ? invoice.getOriginalFilename().trim() : "invoice.pdf";
            asset.setInvoiceFilename(invoiceName);
            asset.setInvoiceContentType(HiringService.resolveContentType(invoiceName, invoice.getContentType()));
        }

        Asset saved = assetRepository.save(asset);
        recordHistory(saved, null, actorUser, "ASSET_UPDATED", "Updated asset details (status=" + saved.getStatus() + ", condition=" + saved.getCondition() + ")");
        return toAssetDto(saved);
    }

    @Transactional
    public AssetDto retireAsset(UUID assetId, String reason, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(assetId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        if (allocationRepository.existsByAssetIdAndStatusIn(assetId, List.of(AllocationStatus.ACTIVE, AllocationStatus.RESERVED))) {
            throw ApiException.badRequest("Cannot retire an asset that is currently allocated or reserved. Return it first.");
        }
        asset.setStatus(AssetStatus.RETIRED);
        Asset saved = assetRepository.save(asset);
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        recordHistory(saved, null, actorUser, "ASSET_RETIRED",
                "Retired/disposed asset" + (reason != null && !reason.isBlank() ? ": " + reason.trim() : ""));
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ASSET_RETIRED", "ASSET", assetId.toString(),
                "Retired asset " + saved.getAssetCode(), null);
        return toAssetDto(saved);
    }

    @Transactional(readOnly = true)
    public HiringService.ResumeFilePayload downloadInvoice(UUID assetId) {
        UUID companyId = TenantContext.requireCompanyId();
        Asset asset = assetRepository.findByIdAndCompanyId(assetId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        if (asset.getInvoiceData() == null || asset.getInvoiceData().length == 0) {
            throw ApiException.notFound("No invoice document uploaded for this asset");
        }
        return new HiringService.ResumeFilePayload(
                asset.getInvoiceData(),
                asset.getInvoiceFilename() != null ? asset.getInvoiceFilename() : "invoice.pdf",
                asset.getInvoiceContentType() != null ? asset.getInvoiceContentType() : "application/pdf"
        );
    }

    @Transactional
    public AssetAllocationDto allocateAsset(AllocateAssetRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(req.getAssetId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));

        if (asset.getStatus() != AssetStatus.AVAILABLE) {
            throw ApiException.badRequest("Asset " + asset.getAssetCode() + " is not available for allocation (current status: " + asset.getStatus() + ")");
        }
        if (allocationRepository.existsByAssetIdAndStatusIn(asset.getId(), List.of(AllocationStatus.ACTIVE, AllocationStatus.RESERVED))) {
            throw ApiException.conflict("Asset " + asset.getAssetCode() + " is already actively allocated or reserved for another employee");
        }

        CompanyMembership member = membershipRepository.findByIdAndCompanyId(req.getMembershipId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee not found"));
        if (member.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(member.getEmploymentStatus())) {
            throw ApiException.badRequest("Cannot allocate asset to an exited or inactive employee");
        }
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        AssetCondition cond = req.getConditionAtAllocation() != null ? req.getConditionAtAllocation() : asset.getCondition();
        AssetAllocation saved = allocationRepository.save(AssetAllocation.builder()
                .company(asset.getCompany())
                .asset(asset)
                .membership(member)
                .allocationDate(req.getAllocationDate() != null ? req.getAllocationDate() : LocalDate.now())
                .expectedReturnDate(req.getExpectedReturnDate())
                .status(AllocationStatus.ACTIVE)
                .conditionAtAllocation(cond)
                .allocationNotes(req.getAllocationNotes())
                .allocatedBy(actorUser)
                .build());

        asset.setStatus(AssetStatus.ALLOCATED);
        assetRepository.save(asset);

        recordHistory(asset, member, actorUser, "ASSET_ALLOCATED",
                "Allocated " + asset.getAssetCode() + " to " + member.getUser().getFullName());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ASSET_ALLOCATED", "ASSET_ALLOCATION", saved.getId().toString(),
                "Allocated " + asset.getAssetCode() + " to " + member.getUser().getEmail(), null);
        return toAllocationDto(saved);
    }

    @Transactional
    public AssetAllocation allocateAssetForOnboarding(
            UUID assetId,
            OnboardingRecord onboarding,
            boolean reserve,
            LocalDate allocationDate,
            LocalDate expectedReturnDate,
            String notes,
            UserPrincipal actor) {
        UUID companyId = onboarding.getCompany().getId();
        Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(assetId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found in Asset Management"));

        if (asset.getStatus() != AssetStatus.AVAILABLE) {
            throw ApiException.badRequest("Asset " + asset.getAssetCode() + " is not available for allocation (current status: " + asset.getStatus() + ")");
        }
        if (allocationRepository.existsByAssetIdAndStatusIn(asset.getId(), List.of(AllocationStatus.ACTIVE, AllocationStatus.RESERVED))) {
            throw ApiException.conflict("Asset " + asset.getAssetCode() + " is already allocated or reserved for another employee");
        }

        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        CompanyMembership member = onboarding.getActivatedMembership();
        AllocationStatus allocStatus = reserve ? AllocationStatus.RESERVED : AllocationStatus.ACTIVE;
        AssetStatus targetAssetStatus = reserve ? AssetStatus.RESERVED : AssetStatus.ALLOCATED;

        AssetAllocation saved = allocationRepository.save(AssetAllocation.builder()
                .company(asset.getCompany())
                .asset(asset)
                .membership(member)
                .onboarding(onboarding)
                .allocationDate(allocationDate != null ? allocationDate : LocalDate.now())
                .expectedReturnDate(expectedReturnDate)
                .status(allocStatus)
                .conditionAtAllocation(asset.getCondition())
                .allocationNotes(notes)
                .allocatedBy(actorUser)
                .build());

        asset.setStatus(targetAssetStatus);
        assetRepository.save(asset);

        String recipientName = resolveEmployeeName(member, onboarding);
        String action = reserve ? "ASSET_RESERVED" : "ASSET_ALLOCATED";
        recordHistory(asset, member, actorUser, action,
                (reserve ? "Reserved " : "Allocated ") + asset.getAssetCode() + " for " + recipientName + " via Onboarding");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                action, "ASSET_ALLOCATION", saved.getId().toString(),
                (reserve ? "Reserved " : "Allocated ") + asset.getAssetCode() + " for " + recipientName, null);
        return saved;
    }

    @Transactional
    public void confirmOnboardingAllocation(UUID allocationId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        AssetAllocation alloc = allocationRepository.findByIdAndCompanyId(allocationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset allocation not found"));
        if (alloc.getStatus() != AllocationStatus.RESERVED) {
            return;
        }
        Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(alloc.getAsset().getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        User actorUser = actor != null ? userRepository.findById(actor.getId()).orElse(null) : null;

        alloc.setStatus(AllocationStatus.ACTIVE);
        allocationRepository.save(alloc);
        asset.setStatus(AssetStatus.ALLOCATED);
        assetRepository.save(asset);

        String recipientName = resolveEmployeeName(alloc.getMembership(), alloc.getOnboarding());
        recordHistory(asset, alloc.getMembership(), actorUser, "RESERVATION_CONFIRMED",
                "Confirmed allocation of " + asset.getAssetCode() + " for " + recipientName);
    }

    @Transactional
    public void confirmReservedAllocationsForOnboarding(OnboardingRecord onboarding, CompanyMembership membership, UserPrincipal actor) {
        List<AssetAllocation> allocations = allocationRepository.findAllByOnboardingIdAndStatusIn(
                onboarding.getId(), List.of(AllocationStatus.RESERVED, AllocationStatus.ACTIVE));
        if (allocations.isEmpty()) return;

        User actorUser = actor != null ? userRepository.findById(actor.getId()).orElse(null) : null;
        for (AssetAllocation alloc : allocations) {
            if (alloc.getMembership() == null && membership != null) {
                alloc.setMembership(membership);
            }
            if (alloc.getStatus() == AllocationStatus.RESERVED) {
                Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(alloc.getAsset().getId(), onboarding.getCompany().getId())
                        .orElse(null);
                alloc.setStatus(AllocationStatus.ACTIVE);
                if (asset != null) {
                    asset.setStatus(AssetStatus.ALLOCATED);
                    assetRepository.save(asset);
                    recordHistory(asset, membership, actorUser, "RESERVATION_CONFIRMED",
                            "Confirmed reserved asset " + asset.getAssetCode() + " upon employee activation for " + resolveEmployeeName(membership, onboarding));
                }
            }
            allocationRepository.save(alloc);

            onboardingAssetReferenceRepository.findByAssetAllocationId(alloc.getId()).ifPresent(ref -> {
                if (ref.getStatus() == AssetAllocationStatus.RESERVED || ref.getStatus() == AssetAllocationStatus.REQUESTED) {
                    ref.setStatus(AssetAllocationStatus.ALLOCATED);
                    onboardingAssetReferenceRepository.save(ref);
                }
            });
        }
    }

    @Transactional
    public void releaseAllocationsOnOnboardingCancel(OnboardingRecord onboarding, UserPrincipal actor) {
        List<AssetAllocation> allocations = allocationRepository.findAllByOnboardingIdAndStatusIn(
                onboarding.getId(), List.of(AllocationStatus.RESERVED, AllocationStatus.ACTIVE));
        if (allocations.isEmpty()) return;

        User actorUser = actor != null ? userRepository.findById(actor.getId()).orElse(null) : null;
        for (AssetAllocation alloc : allocations) {
            Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(alloc.getAsset().getId(), onboarding.getCompany().getId())
                    .orElse(null);
            alloc.setStatus(AllocationStatus.CANCELLED);
            alloc.setActualReturnDate(LocalDate.now());
            alloc.setReturnNotes("Released automatically due to onboarding cancellation");
            alloc.setReturnedBy(actorUser);
            allocationRepository.save(alloc);

            if (asset != null) {
                asset.setStatus(AssetStatus.AVAILABLE);
                assetRepository.save(asset);
                recordHistory(asset, alloc.getMembership(), actorUser, "ONBOARDING_CANCELLED_RELEASE",
                        "Released " + asset.getAssetCode() + " after onboarding cancellation for " + resolveEmployeeName(alloc.getMembership(), onboarding));
            }

            onboardingAssetReferenceRepository.findByAssetAllocationId(alloc.getId()).ifPresent(ref -> {
                ref.setStatus(AssetAllocationStatus.RETURNED);
                onboardingAssetReferenceRepository.save(ref);
            });
        }
    }

    @Transactional
    public AssetAllocationDto returnAsset(UUID allocationId, ReturnAssetRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        AssetAllocation alloc = allocationRepository.findByIdAndCompanyId(allocationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Allocation not found"));
        if (alloc.getStatus() != AllocationStatus.ACTIVE
                && alloc.getStatus() != AllocationStatus.RESERVED
                && alloc.getStatus() != AllocationStatus.RETURN_REQUESTED) {
            throw ApiException.badRequest("This allocation is already closed");
        }
        Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(alloc.getAsset().getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        AssetCondition returnCond = req != null && req.getConditionAtReturn() != null
                ? req.getConditionAtReturn()
                : (alloc.getReturnRequestCondition() != null ? alloc.getReturnRequestCondition() : asset.getCondition());
        boolean needsMaintenance = req != null && Boolean.TRUE.equals(req.getRequiresMaintenance());
        LocalDate returnDate = req != null && req.getReturnDate() != null ? req.getReturnDate() : LocalDate.now();
        String returnNotes = req != null && req.getReturnNotes() != null
                ? req.getReturnNotes()
                : alloc.getReturnRequestNotes();

        alloc.setStatus(AllocationStatus.RETURNED);
        alloc.setActualReturnDate(returnDate);
        alloc.setConditionAtReturn(returnCond);
        alloc.setReturnNotes(returnNotes);
        alloc.setReturnedBy(actorUser);
        AssetAllocation saved = allocationRepository.save(alloc);

        asset.setCondition(returnCond);
        if (needsMaintenance) {
            asset.setStatus(AssetStatus.UNDER_MAINTENANCE);
            maintenanceRepository.save(AssetMaintenance.builder()
                    .company(asset.getCompany())
                    .asset(asset)
                    .issueDescription(returnNotes != null && !returnNotes.isBlank()
                            ? "Flagged during return inspection: " + returnNotes
                            : "Flagged for maintenance during return inspection")
                    .maintenanceType(returnCond == AssetCondition.DAMAGED ? MaintenanceType.DAMAGE : MaintenanceType.REPAIR)
                    .reportedDate(returnDate)
                    .status(MaintenanceStatus.OPEN)
                    .reportedBy(actorUser)
                    .build());
        } else {
            asset.setStatus(returnCond == AssetCondition.DAMAGED ? AssetStatus.DAMAGED : AssetStatus.AVAILABLE);
        }
        assetRepository.save(asset);

        onboardingAssetReferenceRepository.findByAssetAllocationId(saved.getId()).ifPresent(ref -> {
            ref.setStatus(AssetAllocationStatus.RETURNED);
            if (returnNotes != null && !returnNotes.isBlank()) {
                ref.setNotes(returnNotes);
            }
            onboardingAssetReferenceRepository.save(ref);
        });

        recordHistory(asset, alloc.getMembership(), actorUser, "ASSET_RETURNED",
                "Returned " + asset.getAssetCode() + " from " + resolveEmployeeName(alloc.getMembership(), alloc.getOnboarding())
                        + " (condition: " + returnCond + ", nextStatus: " + asset.getStatus() + ")");
        return toAllocationDto(saved);
    }

    @Transactional
    public AssetAllocationDto transferAsset(UUID allocationId, TransferAssetRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        AssetAllocation oldAlloc = allocationRepository.findByIdAndCompanyId(allocationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Allocation not found"));
        if (oldAlloc.getStatus() != AllocationStatus.ACTIVE) {
            throw ApiException.badRequest("Only active allocations can be transferred");
        }
        Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(oldAlloc.getAsset().getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        CompanyMembership target = membershipRepository.findByIdAndCompanyId(req.getTargetMembershipId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Target employee not found"));
        if (target.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(target.getEmploymentStatus())) {
            throw ApiException.badRequest("Cannot transfer asset to an exited or inactive employee");
        }
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        LocalDate transferDate = req.getTransferDate() != null ? req.getTransferDate() : LocalDate.now();
        oldAlloc.setStatus(AllocationStatus.TRANSFERRED);
        oldAlloc.setActualReturnDate(transferDate);
        oldAlloc.setReturnNotes("Transferred to " + target.getUser().getFullName());
        oldAlloc.setReturnedBy(actorUser);
        allocationRepository.save(oldAlloc);

        onboardingAssetReferenceRepository.findByAssetAllocationId(oldAlloc.getId()).ifPresent(ref -> {
            ref.setStatus(AssetAllocationStatus.RETURNED);
            onboardingAssetReferenceRepository.save(ref);
        });

        String prevOwner = resolveEmployeeName(oldAlloc.getMembership(), oldAlloc.getOnboarding());
        AssetCondition cond = req.getConditionAtTransfer() != null ? req.getConditionAtTransfer() : asset.getCondition();
        AssetAllocation newAlloc = allocationRepository.save(AssetAllocation.builder()
                .company(asset.getCompany())
                .asset(asset)
                .membership(target)
                .allocationDate(transferDate)
                .expectedReturnDate(req.getExpectedReturnDate())
                .status(AllocationStatus.ACTIVE)
                .conditionAtAllocation(cond)
                .allocationNotes(req.getNotes() != null ? req.getNotes() : "Transferred from " + prevOwner)
                .allocatedBy(actorUser)
                .build());

        asset.setCondition(cond);
        asset.setStatus(AssetStatus.ALLOCATED);
        assetRepository.save(asset);

        recordHistory(asset, target, actorUser, "ASSET_TRANSFERRED",
                "Transferred " + asset.getAssetCode() + " from " + prevOwner + " to " + target.getUser().getFullName());
        return toAllocationDto(newAlloc);
    }

    @Transactional(readOnly = true)
    public List<AssetAllocationDto> listAllocations(UUID membershipId, boolean activeOnly) {
        UUID companyId = TenantContext.requireCompanyId();
        List<AssetAllocation> list = membershipId != null
                ? allocationRepository.findAllByCompanyIdAndMembershipIdOrderByCreatedAtDesc(companyId, membershipId)
                : allocationRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        return list.stream()
                .filter(a -> !activeOnly || a.getStatus() == AllocationStatus.ACTIVE || a.getStatus() == AllocationStatus.RETURN_REQUESTED)
                .map(this::toAllocationDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AssetAllocationDto> listMyAllocations(UserPrincipal principal) {
        UUID companyId = TenantContext.requireCompanyId();
        return allocationRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(al -> isOwnedByPrincipal(al, principal.getId()))
                .map(this::toAllocationDto)
                .toList();
    }

    @Transactional
    public AssetAllocationDto requestMyAssetReturn(UUID allocationId, RequestAssetReturnRequest req, UserPrincipal principal) {
        UUID companyId = TenantContext.requireCompanyId();
        AssetAllocation alloc = allocationRepository.findByIdAndCompanyId(allocationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Allocation not found"));
        if (!isOwnedByPrincipal(alloc, principal.getId())) {
            throw ApiException.forbidden("You can only request return for assets allocated to you");
        }
        if (alloc.getStatus() != AllocationStatus.ACTIVE) {
            throw ApiException.badRequest("Only active asset allocations can be requested for return");
        }
        alloc.setStatus(AllocationStatus.RETURN_REQUESTED);
        alloc.setReturnRequestedAt(Instant.now());
        alloc.setReturnRequestedBy(principal.getId());
        alloc.setReturnRequestCondition(req != null && req.getConditionAtReturn() != null
                ? req.getConditionAtReturn()
                : alloc.getAsset().getCondition());
        alloc.setReturnRequestNotes(req != null && req.getReturnNotes() != null && !req.getReturnNotes().isBlank()
                ? req.getReturnNotes().trim()
                : null);
        AssetAllocation saved = allocationRepository.save(alloc);

        User actorUser = userRepository.findById(principal.getId()).orElse(null);
        recordHistory(alloc.getAsset(), alloc.getMembership(), actorUser, "RETURN_REQUESTED",
                "Employee initiated return request for " + alloc.getAsset().getAssetCode()
                        + (saved.getReturnRequestNotes() != null ? ": " + saved.getReturnRequestNotes() : ""));
        auditService.log(companyId, principal.getId(), principal.getEmail(),
                "ASSET_RETURN_REQUESTED", "ASSET_ALLOCATION", saved.getId().toString(),
                "Return requested for " + alloc.getAsset().getAssetCode(), null);
        return toAllocationDto(saved);
    }

    @Transactional
    public AssetAllocationDto rejectReturnRequest(UUID allocationId, String reason, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        AssetAllocation alloc = allocationRepository.findByIdAndCompanyId(allocationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Allocation not found"));
        if (alloc.getStatus() != AllocationStatus.RETURN_REQUESTED) {
            throw ApiException.badRequest("This allocation does not have a pending return request");
        }
        alloc.setStatus(AllocationStatus.ACTIVE);
        if (reason != null && !reason.isBlank()) {
            alloc.setReturnNotes("Return request declined: " + reason.trim());
        }
        AssetAllocation saved = allocationRepository.save(alloc);
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        recordHistory(alloc.getAsset(), alloc.getMembership(), actorUser, "RETURN_REJECTED",
                "Return request declined for " + alloc.getAsset().getAssetCode()
                        + (reason != null && !reason.isBlank() ? ": " + reason.trim() : ""));
        return toAllocationDto(saved);
    }

    private boolean isOwnedByPrincipal(AssetAllocation al, UUID userId) {
        if (al.getMembership() != null && al.getMembership().getUser() != null
                && userId.equals(al.getMembership().getUser().getId())) {
            return true;
        }
        return al.getOnboarding() != null && al.getOnboarding().getCandidateUser() != null
                && userId.equals(al.getOnboarding().getCandidateUser().getId());
    }

    @Transactional(readOnly = true)
    public List<AssetMaintenanceDto> listMaintenance(UUID assetId, MaintenanceStatus status, String category) {
        UUID companyId = TenantContext.requireCompanyId();
        List<AssetMaintenance> list = assetId != null
                ? maintenanceRepository.findAllByCompanyIdAndAssetIdOrderByCreatedAtDesc(companyId, assetId)
                : maintenanceRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        return list.stream()
                .filter(m -> status == null || m.getStatus() == status)
                .filter(m -> category == null || category.isBlank() || category.equalsIgnoreCase(m.getAsset().getCategory()))
                .map(this::toMaintenanceDto)
                .toList();
    }

    @Transactional
    public List<AssetCategoryDto> listCategories() {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        ensureDefaultCategories(company);
        return categoryRepository.findAllByCompanyIdOrderByNameAsc(companyId).stream()
                .map(c -> AssetCategoryDto.builder()
                        .id(c.getId())
                        .name(c.getName())
                        .code(c.getCode())
                        .systemDefault(c.isSystemDefault())
                        .assetCount(assetRepository.countByCompanyIdAndCategoryIgnoreCase(companyId, c.getCode()))
                        .createdAt(c.getCreatedAt())
                        .build())
                .toList();
    }

    @Transactional
    public AssetCategoryDto createCategory(SaveAssetCategoryRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        ensureDefaultCategories(company);
        String name = req.getName().trim();
        if (categoryRepository.existsByCompanyIdAndNameIgnoreCase(companyId, name)) {
            throw ApiException.conflict("Category '" + name + "' already exists");
        }
        String code = name.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]+", "_").replaceAll("^_|_$", "");
        if (code.isBlank()) {
            code = "CUSTOM_" + System.currentTimeMillis();
        }
        if (categoryRepository.existsByCompanyIdAndCodeIgnoreCase(companyId, code)) {
            throw ApiException.conflict("A category with code '" + code + "' already exists");
        }
        AssetCategoryEntity saved = categoryRepository.save(AssetCategoryEntity.builder()
                .company(company)
                .name(name)
                .code(code)
                .systemDefault(false)
                .build());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ASSET_CATEGORY_CREATED", "ASSET_CATEGORY", saved.getId().toString(),
                "Created asset category: " + saved.getName(), null);
        return AssetCategoryDto.builder()
                .id(saved.getId())
                .name(saved.getName())
                .code(saved.getCode())
                .systemDefault(saved.isSystemDefault())
                .assetCount(0L)
                .createdAt(saved.getCreatedAt())
                .build();
    }

    @Transactional
    public AssetCategoryDto updateCategory(UUID categoryId, SaveAssetCategoryRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        AssetCategoryEntity cat = categoryRepository.findByIdAndCompanyId(categoryId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset category not found"));
        String newName = req.getName().trim();
        if (!cat.getName().equalsIgnoreCase(newName)
                && categoryRepository.existsByCompanyIdAndNameIgnoreCase(companyId, newName)) {
            throw ApiException.conflict("Category '" + newName + "' already exists");
        }
        cat.setName(newName);
        AssetCategoryEntity saved = categoryRepository.save(cat);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ASSET_CATEGORY_UPDATED", "ASSET_CATEGORY", saved.getId().toString(),
                "Updated asset category name to: " + saved.getName(), null);
        return AssetCategoryDto.builder()
                .id(saved.getId())
                .name(saved.getName())
                .code(saved.getCode())
                .systemDefault(saved.isSystemDefault())
                .assetCount(assetRepository.countByCompanyIdAndCategoryIgnoreCase(companyId, saved.getCode()))
                .createdAt(saved.getCreatedAt())
                .build();
    }

    @Transactional
    public void deleteCategory(UUID categoryId, String reassignToCode, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        AssetCategoryEntity cat = categoryRepository.findByIdAndCompanyId(categoryId, companyId)
                .orElseThrow(() -> ApiException.notFound("Asset category not found"));
        long count = assetRepository.countByCompanyIdAndCategoryIgnoreCase(companyId, cat.getCode());
        if (count > 0) {
            if (reassignToCode == null || reassignToCode.isBlank()) {
                throw ApiException.conflict("Cannot delete category '" + cat.getName() + "' because " + count
                        + " asset(s) are assigned to it. Reassign those assets before deleting.");
            }
            String targetCode = reassignToCode.trim().toUpperCase(Locale.ROOT);
            if (targetCode.equalsIgnoreCase(cat.getCode())) {
                throw ApiException.badRequest("Cannot reassign assets to the category being deleted");
            }
            categoryRepository.findByCompanyIdAndCodeIgnoreCase(companyId, targetCode)
                    .orElseThrow(() -> ApiException.notFound("Target reassignment category not found"));
            List<Asset> toMove = assetRepository.findAllByCompanyIdAndCategoryIgnoreCase(companyId, cat.getCode());
            for (Asset a : toMove) {
                a.setCategory(targetCode);
            }
            assetRepository.saveAll(toMove);
        }
        categoryRepository.delete(cat);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ASSET_CATEGORY_DELETED", "ASSET_CATEGORY", categoryId.toString(),
                "Deleted asset category: " + cat.getName(), null);
    }

    private void ensureDefaultCategories(Company company) {
        if (categoryRepository.countByCompanyId(company.getId()) > 0) {
            return;
        }
        List<String[]> defaults = List.of(
                new String[]{"LAPTOP", "Laptop"},
                new String[]{"DESKTOP", "Desktop"},
                new String[]{"MOBILE", "Mobile"},
                new String[]{"MONITOR", "Monitor"},
                new String[]{"KEYBOARD", "Keyboard"},
                new String[]{"MOUSE", "Mouse"},
                new String[]{"ACCESSORY", "Accessory"},
                new String[]{"PRINTER", "Printer"},
                new String[]{"OFFICE_EQUIPMENT", "Office Equipment"},
                new String[]{"OTHER_IT", "Other"}
        );
        for (String[] def : defaults) {
            categoryRepository.save(AssetCategoryEntity.builder()
                    .company(company)
                    .code(def[0])
                    .name(def[1])
                    .systemDefault(true)
                    .build());
        }
    }

    @Transactional
    public AssetMaintenanceDto createMaintenance(SaveMaintenanceRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(req.getAssetId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        if (allocationRepository.existsByAssetIdAndStatusIn(asset.getId(), List.of(AllocationStatus.ACTIVE, AllocationStatus.RESERVED))) {
            throw ApiException.badRequest("Return the asset from its current employee before placing it under maintenance.");
        }
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        AssetMaintenance saved = maintenanceRepository.save(AssetMaintenance.builder()
                .company(asset.getCompany())
                .asset(asset)
                .issueDescription(req.getIssueDescription().trim())
                .maintenanceType(req.getMaintenanceType() != null ? req.getMaintenanceType() : MaintenanceType.REPAIR)
                .vendor(req.getVendor())
                .cost(req.getCost() != null ? req.getCost() : BigDecimal.ZERO)
                .reportedDate(req.getReportedDate() != null ? req.getReportedDate() : LocalDate.now())
                .status(MaintenanceStatus.OPEN)
                .reportedBy(actorUser)
                .build());

        asset.setStatus(AssetStatus.UNDER_MAINTENANCE);
        if (saved.getMaintenanceType() == MaintenanceType.DAMAGE) {
            asset.setCondition(AssetCondition.DAMAGED);
        }
        assetRepository.save(asset);

        recordHistory(asset, null, actorUser, "MAINTENANCE_LOGGED",
                "Logged " + saved.getMaintenanceType() + ": " + saved.getIssueDescription());
        return toMaintenanceDto(saved);
    }

    @Transactional
    public AssetMaintenanceDto resolveMaintenance(UUID maintenanceId, ResolveMaintenanceRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        AssetMaintenance m = maintenanceRepository.findByIdAndCompanyId(maintenanceId, companyId)
                .orElseThrow(() -> ApiException.notFound("Maintenance record not found"));
        Asset asset = assetRepository.findByIdAndCompanyIdForUpdate(m.getAsset().getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Asset not found"));
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        m.setStatus(req.getStatus());
        if (req.getFinalCost() != null) m.setCost(req.getFinalCost());
        if (req.getResolutionNotes() != null) m.setResolutionNotes(req.getResolutionNotes());
        if (req.getStatus() == MaintenanceStatus.COMPLETED || req.getStatus() == MaintenanceStatus.CANCELLED) {
            m.setCompletedDate(LocalDate.now());
            AssetCondition nextCond = req.getResultingCondition() != null ? req.getResultingCondition() : AssetCondition.GOOD;
            asset.setCondition(nextCond);
            asset.setStatus(nextCond == AssetCondition.DAMAGED ? AssetStatus.DAMAGED : AssetStatus.AVAILABLE);
            assetRepository.save(asset);
        }
        AssetMaintenance saved = maintenanceRepository.save(m);
        recordHistory(asset, null, actorUser, "MAINTENANCE_UPDATED",
                "Maintenance " + saved.getStatus() + (saved.getResolutionNotes() != null ? ": " + saved.getResolutionNotes() : ""));
        return toMaintenanceDto(saved);
    }

    @Transactional(readOnly = true)
    public List<AssetHistoryDto> listHistory(UUID assetId) {
        UUID companyId = TenantContext.requireCompanyId();
        List<AssetHistory> list = assetId != null
                ? historyRepository.findAllByCompanyIdAndAssetIdOrderByCreatedAtDesc(companyId, assetId)
                : historyRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        return list.stream().map(this::toHistoryDto).toList();
    }

    private void recordHistory(Asset asset, CompanyMembership member, User actor, String action, String details) {
        historyRepository.save(AssetHistory.builder()
                .company(asset.getCompany())
                .asset(asset)
                .membership(member)
                .action(action)
                .details(details)
                .actorUser(actor)
                .build());
    }

    private String resolveEmployeeName(CompanyMembership member, OnboardingRecord onboarding) {
        if (member != null && member.getUser() != null) {
            return member.getUser().getFullName();
        }
        if (onboarding != null && onboarding.getCandidateUser() != null) {
            return onboarding.getCandidateUser().getFullName();
        }
        return "Unassigned";
    }

    private String resolveEmployeeId(CompanyMembership member, OnboardingRecord onboarding) {
        if (member != null && member.getEmployeeId() != null) {
            return member.getEmployeeId();
        }
        if (onboarding != null) {
            return onboarding.getEmployeeIdCode();
        }
        return null;
    }

    private String resolveDepartmentName(CompanyMembership member, OnboardingRecord onboarding) {
        if (member != null && member.getDepartment() != null) {
            return member.getDepartment().getName();
        }
        if (onboarding != null && onboarding.getDepartment() != null) {
            return onboarding.getDepartment().getName();
        }
        return null;
    }

    private AssetDto toAssetDto(Asset a) {
        Optional<AssetAllocation> active = allocationRepository.findByAssetIdAndStatusIn(
                a.getId(), List.of(AllocationStatus.ACTIVE, AllocationStatus.RESERVED));
        return AssetDto.builder()
                .id(a.getId())
                .assetCode(a.getAssetCode())
                .name(a.getName())
                .category(a.getCategory())
                .brand(a.getBrand())
                .model(a.getModel())
                .serialNumber(a.getSerialNumber())
                .purchaseDate(a.getPurchaseDate())
                .purchaseCost(a.getPurchaseCost())
                .warrantyExpiryDate(a.getWarrantyExpiryDate())
                .vendor(a.getVendor())
                .condition(a.getCondition())
                .status(a.getStatus())
                .description(a.getDescription())
                .invoiceFilename(a.getInvoiceFilename())
                .hasInvoice(a.getInvoiceData() != null && a.getInvoiceData().length > 0)
                .currentAllocationId(active.map(AssetAllocation::getId).orElse(null))
                .allocatedToMembershipId(active.map(al -> al.getMembership() != null ? al.getMembership().getId() : null).orElse(null))
                .allocatedToOnboardingId(active.map(al -> al.getOnboarding() != null ? al.getOnboarding().getId() : null).orElse(null))
                .allocatedToName(active.map(al -> resolveEmployeeName(al.getMembership(), al.getOnboarding())).orElse(null))
                .allocatedToEmployeeId(active.map(al -> resolveEmployeeId(al.getMembership(), al.getOnboarding())).orElse(null))
                .allocatedToDepartment(active.map(al -> resolveDepartmentName(al.getMembership(), al.getOnboarding())).orElse(null))
                .allocationDate(active.map(AssetAllocation::getAllocationDate).orElse(null))
                .createdAt(a.getCreatedAt())
                .build();
    }

    private AssetAllocationDto toAllocationDto(AssetAllocation al) {
        return AssetAllocationDto.builder()
                .id(al.getId())
                .assetId(al.getAsset().getId())
                .assetCode(al.getAsset().getAssetCode())
                .assetName(al.getAsset().getName())
                .assetCategory(al.getAsset().getCategory())
                .assetBrand(al.getAsset().getBrand())
                .assetModel(al.getAsset().getModel())
                .serialNumber(al.getAsset().getSerialNumber())
                .membershipId(al.getMembership() != null ? al.getMembership().getId() : null)
                .onboardingId(al.getOnboarding() != null ? al.getOnboarding().getId() : null)
                .employeeName(resolveEmployeeName(al.getMembership(), al.getOnboarding()))
                .employeeId(resolveEmployeeId(al.getMembership(), al.getOnboarding()))
                .departmentName(resolveDepartmentName(al.getMembership(), al.getOnboarding()))
                .allocationDate(al.getAllocationDate())
                .expectedReturnDate(al.getExpectedReturnDate())
                .actualReturnDate(al.getActualReturnDate())
                .status(al.getStatus())
                .conditionAtAllocation(al.getConditionAtAllocation())
                .conditionAtReturn(al.getConditionAtReturn())
                .allocationNotes(al.getAllocationNotes())
                .returnNotes(al.getReturnNotes())
                .assetCondition(al.getAsset().getCondition())
                .returnRequestedAt(al.getReturnRequestedAt())
                .returnRequestCondition(al.getReturnRequestCondition())
                .returnRequestNotes(al.getReturnRequestNotes())
                .allocatedByName(al.getAllocatedBy() != null ? al.getAllocatedBy().getFullName() : null)
                .createdAt(al.getCreatedAt())
                .build();
    }

    private AssetMaintenanceDto toMaintenanceDto(AssetMaintenance m) {
        return AssetMaintenanceDto.builder()
                .id(m.getId())
                .assetId(m.getAsset().getId())
                .assetCode(m.getAsset().getAssetCode())
                .assetName(m.getAsset().getName())
                .assetCategory(m.getAsset().getCategory())
                .issueDescription(m.getIssueDescription())
                .maintenanceType(m.getMaintenanceType())
                .vendor(m.getVendor())
                .cost(m.getCost())
                .reportedDate(m.getReportedDate())
                .completedDate(m.getCompletedDate())
                .status(m.getStatus())
                .resolutionNotes(m.getResolutionNotes())
                .reportedByName(m.getReportedBy() != null ? m.getReportedBy().getFullName() : null)
                .createdAt(m.getCreatedAt())
                .build();
    }

    private AssetHistoryDto toHistoryDto(AssetHistory h) {
        return AssetHistoryDto.builder()
                .id(h.getId())
                .assetId(h.getAsset().getId())
                .assetCode(h.getAsset().getAssetCode())
                .assetName(h.getAsset().getName())
                .employeeName(h.getMembership() != null ? h.getMembership().getUser().getFullName() : null)
                .action(h.getAction())
                .details(h.getDetails())
                .actorName(h.getActorUser() != null ? h.getActorUser().getFullName() : "System")
                .createdAt(h.getCreatedAt())
                .build();
    }
}
