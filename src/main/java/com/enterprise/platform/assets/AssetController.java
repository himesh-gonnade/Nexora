package com.enterprise.platform.assets;

import com.enterprise.platform.assets.dto.AssetDtos.*;
import com.enterprise.platform.assets.model.AssetEnums.*;
import com.enterprise.platform.assets.service.AssetService;
import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.HiringService;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/assets")
@RequiredArgsConstructor
@RequiresModule("ASSET_MANAGEMENT")
@Tag(name = "Asset Management", description = "Company asset inventory, allocations, availability, maintenance, and history")
public class AssetController {

    private final AssetService assetService;
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    @GetMapping("/dashboard")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.manage')")
    public ResponseEntity<ApiResponse<AssetDashboardDto>> dashboard() {
        return ResponseEntity.ok(ApiResponse.ok(assetService.getDashboard()));
    }

    @GetMapping
    @PreAuthorize("hasAnyAuthority('assets.view','assets.manage','assets.allocate','onboarding.it.view','onboarding.it.assign','onboarding.it.create')")
    public ResponseEntity<ApiResponse<List<AssetDto>>> listAssets(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) AssetCondition condition,
            @RequestParam(required = false) AssetStatus status) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.listAssets(search, category, condition, status)));
    }

    @GetMapping("/categories")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.manage','assets.allocate','onboarding.it.view','onboarding.it.assign','onboarding.it.create')")
    public ResponseEntity<ApiResponse<List<AssetCategoryDto>>> listCategories() {
        return ResponseEntity.ok(ApiResponse.ok(assetService.listCategories()));
    }

    @PostMapping("/categories")
    @PreAuthorize("hasAuthority('assets.manage')")
    public ResponseEntity<ApiResponse<AssetCategoryDto>> createCategory(
            @Valid @RequestBody SaveAssetCategoryRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Asset category created", assetService.createCategory(req, principal)));
    }

    @PutMapping("/categories/{categoryId}")
    @PreAuthorize("hasAuthority('assets.manage')")
    public ResponseEntity<ApiResponse<AssetCategoryDto>> updateCategory(
            @PathVariable UUID categoryId,
            @Valid @RequestBody SaveAssetCategoryRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Asset category updated", assetService.updateCategory(categoryId, req, principal)));
    }

    @DeleteMapping("/categories/{categoryId}")
    @PreAuthorize("hasAuthority('assets.manage')")
    public ResponseEntity<ApiResponse<Void>> deleteCategory(
            @PathVariable UUID categoryId,
            @RequestParam(required = false) String reassignTo,
            @AuthenticationPrincipal UserPrincipal principal) {
        assetService.deleteCategory(categoryId, reassignTo, principal);
        return ResponseEntity.ok(ApiResponse.ok("Asset category deleted", null));
    }

    @GetMapping("/{assetId}")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.manage','assets.allocate','onboarding.it.view','onboarding.it.assign','onboarding.it.create')")
    public ResponseEntity<ApiResponse<AssetDto>> getAsset(@PathVariable UUID assetId) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.getAsset(assetId)));
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAuthority('assets.manage')")
    public ResponseEntity<ApiResponse<AssetDto>> createAssetJson(
            @Valid @RequestBody SaveAssetRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Asset created", assetService.createAsset(req, null, principal)));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('assets.manage')")
    public ResponseEntity<ApiResponse<AssetDto>> createAssetMultipart(
            @RequestPart("data") String dataJson,
            @RequestPart(value = "invoice", required = false) MultipartFile invoice,
            @AuthenticationPrincipal UserPrincipal principal) {
        SaveAssetRequest req;
        try {
            req = objectMapper.readValue(dataJson, SaveAssetRequest.class);
        } catch (Exception e) {
            throw ApiException.badRequest("Invalid asset payload");
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Asset created", assetService.createAsset(req, invoice, principal)));
    }

    @PutMapping(value = "/{assetId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAuthority('assets.manage')")
    public ResponseEntity<ApiResponse<AssetDto>> updateAssetJson(
            @PathVariable UUID assetId,
            @Valid @RequestBody SaveAssetRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Asset updated", assetService.updateAsset(assetId, req, null, principal)));
    }

    @PutMapping(value = "/{assetId}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('assets.manage')")
    public ResponseEntity<ApiResponse<AssetDto>> updateAssetMultipart(
            @PathVariable UUID assetId,
            @RequestPart("data") String dataJson,
            @RequestPart(value = "invoice", required = false) MultipartFile invoice,
            @AuthenticationPrincipal UserPrincipal principal) {
        SaveAssetRequest req;
        try {
            req = objectMapper.readValue(dataJson, SaveAssetRequest.class);
        } catch (Exception e) {
            throw ApiException.badRequest("Invalid asset payload");
        }
        return ResponseEntity.ok(ApiResponse.ok("Asset updated", assetService.updateAsset(assetId, req, invoice, principal)));
    }

    @PostMapping("/{assetId}/retire")
    @PreAuthorize("hasAuthority('assets.manage')")
    public ResponseEntity<ApiResponse<AssetDto>> retireAsset(
            @PathVariable UUID assetId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        String reason = body != null ? body.get("reason") : null;
        return ResponseEntity.ok(ApiResponse.ok("Asset retired", assetService.retireAsset(assetId, reason, principal)));
    }

    @GetMapping("/{assetId}/invoice")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.manage')")
    public ResponseEntity<byte[]> downloadInvoice(@PathVariable UUID assetId) {
        HiringService.ResumeFilePayload payload = assetService.downloadInvoice(assetId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @GetMapping("/allocations")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.manage','assets.allocate')")
    public ResponseEntity<ApiResponse<List<AssetAllocationDto>>> listAllocations(
            @RequestParam(required = false) UUID membershipId,
            @RequestParam(defaultValue = "false") boolean activeOnly) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.listAllocations(membershipId, activeOnly)));
    }

    @GetMapping("/my-allocations")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<AssetAllocationDto>>> listMyAllocations(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.listMyAllocations(principal)));
    }

    @PostMapping("/my-allocations/{allocationId}/request-return")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<AssetAllocationDto>> requestMyAssetReturn(
            @PathVariable UUID allocationId,
            @RequestBody(required = false) RequestAssetReturnRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Asset return requested", assetService.requestMyAssetReturn(allocationId, req, principal)));
    }

    @PostMapping("/allocations/{allocationId}/reject-return")
    @PreAuthorize("hasAnyAuthority('assets.allocate','assets.manage')")
    public ResponseEntity<ApiResponse<AssetAllocationDto>> rejectReturnRequest(
            @PathVariable UUID allocationId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal) {
        String reason = body != null ? body.get("reason") : null;
        return ResponseEntity.ok(ApiResponse.ok("Return request rejected", assetService.rejectReturnRequest(allocationId, reason, principal)));
    }

    @PostMapping("/allocations")
    @PreAuthorize("hasAuthority('assets.allocate')")
    public ResponseEntity<ApiResponse<AssetAllocationDto>> allocateAsset(
            @Valid @RequestBody AllocateAssetRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Asset allocated", assetService.allocateAsset(req, principal)));
    }

    @PostMapping("/allocations/{allocationId}/return")
    @PreAuthorize("hasAuthority('assets.allocate')")
    public ResponseEntity<ApiResponse<AssetAllocationDto>> returnAsset(
            @PathVariable UUID allocationId,
            @RequestBody(required = false) ReturnAssetRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Asset returned", assetService.returnAsset(allocationId, req, principal)));
    }

    @PostMapping("/allocations/{allocationId}/transfer")
    @PreAuthorize("hasAuthority('assets.allocate')")
    public ResponseEntity<ApiResponse<AssetAllocationDto>> transferAsset(
            @PathVariable UUID allocationId,
            @Valid @RequestBody TransferAssetRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Asset transferred", assetService.transferAsset(allocationId, req, principal)));
    }

    @GetMapping("/maintenance")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.maintenance','assets.manage')")
    public ResponseEntity<ApiResponse<List<AssetMaintenanceDto>>> listMaintenance(
            @RequestParam(required = false) UUID assetId,
            @RequestParam(required = false) MaintenanceStatus status,
            @RequestParam(required = false) String category) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.listMaintenance(assetId, status, category)));
    }

    @PostMapping("/maintenance")
    @PreAuthorize("hasAnyAuthority('assets.maintenance','assets.manage')")
    public ResponseEntity<ApiResponse<AssetMaintenanceDto>> createMaintenance(
            @Valid @RequestBody SaveMaintenanceRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Maintenance record created", assetService.createMaintenance(req, principal)));
    }

    @PostMapping("/maintenance/{maintenanceId}/resolve")
    @PreAuthorize("hasAnyAuthority('assets.maintenance','assets.manage')")
    public ResponseEntity<ApiResponse<AssetMaintenanceDto>> resolveMaintenance(
            @PathVariable UUID maintenanceId,
            @Valid @RequestBody ResolveMaintenanceRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Maintenance updated", assetService.resolveMaintenance(maintenanceId, req, principal)));
    }

    @GetMapping("/allocations/grouped-by-employee")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.manage','assets.allocate')")
    public ResponseEntity<ApiResponse<List<EmployeeAssetGroupDto>>> groupedEmployeeAssets(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) UUID departmentId,
            @RequestParam(required = false) UUID membershipId,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.getEmployeeAssetGroups(search, departmentId, membershipId, status)));
    }

    @GetMapping("/damages")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.maintenance','assets.manage')")
    public ResponseEntity<ApiResponse<List<AssetDamageDto>>> listDamages(
            @RequestParam(required = false) DamageStatus status,
            @RequestParam(required = false) DamageSeverity severity,
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.listDamages(status, severity, search)));
    }

    @PostMapping(value = "/damages", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAnyAuthority('assets.maintenance','assets.manage','assets.allocate')")
    public ResponseEntity<ApiResponse<AssetDamageDto>> reportDamageJson(
            @Valid @RequestBody ReportDamageRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Damage reported", assetService.reportDamage(req, null, principal)));
    }

    @PostMapping(value = "/damages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('assets.maintenance','assets.manage','assets.allocate')")
    public ResponseEntity<ApiResponse<AssetDamageDto>> reportDamageMultipart(
            @RequestPart("data") String dataJson,
            @RequestPart(value = "evidence", required = false) MultipartFile evidence,
            @AuthenticationPrincipal UserPrincipal principal) {
        ReportDamageRequest req;
        try {
            req = objectMapper.readValue(dataJson, ReportDamageRequest.class);
        } catch (Exception e) {
            throw ApiException.badRequest("Invalid damage payload");
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Damage reported", assetService.reportDamage(req, evidence, principal)));
    }

    @PostMapping(value = "/damages/{damageId}/evidence", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('assets.maintenance','assets.manage','assets.allocate')")
    public ResponseEntity<ApiResponse<AssetDamageDto>> uploadDamageEvidence(
            @PathVariable UUID damageId,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Damage evidence uploaded", assetService.uploadDamageEvidence(damageId, file, principal)));
    }

    @GetMapping("/damages/{damageId}/evidence/download")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.maintenance','assets.manage')")
    public ResponseEntity<byte[]> downloadDamageEvidence(@PathVariable UUID damageId) {
        HiringService.ResumeFilePayload payload = assetService.downloadDamageEvidence(damageId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @PostMapping("/damages/{damageId}/assess")
    @PreAuthorize("hasAnyAuthority('assets.maintenance','assets.manage')")
    public ResponseEntity<ApiResponse<AssetDamageDto>> assessDamage(
            @PathVariable UUID damageId,
            @Valid @RequestBody AssessDamageRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Damage assessment saved", assetService.assessDamage(damageId, req, principal)));
    }

    @PostMapping("/damages/{damageId}/pay-recovery")
    @PreAuthorize("hasAnyAuthority('assets.maintenance','assets.manage')")
    public ResponseEntity<ApiResponse<AssetDamageDto>> payDamageRecovery(
            @PathVariable UUID damageId,
            @Valid @RequestBody PayDamageRecoveryRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok("Recovery payment recorded", assetService.payDamageRecovery(damageId, req, principal)));
    }

    @PostMapping("/damages/{damageId}/send-for-repair")
    @PreAuthorize("hasAnyAuthority('assets.maintenance','assets.manage')")
    public ResponseEntity<ApiResponse<AssetMaintenanceDto>> sendDamageForRepair(
            @PathVariable UUID damageId,
            @Valid @RequestBody SendForRepairRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Asset sent for repair", assetService.sendDamageForRepair(damageId, req, principal)));
    }

    @PostMapping(value = "/maintenance/{maintenanceId}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('assets.maintenance','assets.manage')")
    public ResponseEntity<ApiResponse<MaintenanceDocumentDto>> uploadMaintenanceDocument(
            @PathVariable UUID maintenanceId,
            @RequestParam(required = false) MaintenanceDocumentType documentType,
            @RequestParam(required = false) String title,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Repair document uploaded",
                        assetService.uploadMaintenanceDocument(maintenanceId, documentType, title, file, principal)));
    }

    @GetMapping("/maintenance/documents/{docId}/download")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.maintenance','assets.manage')")
    public ResponseEntity<byte[]> downloadMaintenanceDocument(@PathVariable UUID docId) {
        HiringService.ResumeFilePayload payload = assetService.downloadMaintenanceDocument(docId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + payload.filename().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }

    @GetMapping("/history")
    @PreAuthorize("hasAnyAuthority('assets.view','assets.manage')")
    public ResponseEntity<ApiResponse<List<AssetHistoryDto>>> listHistory(
            @RequestParam(required = false) UUID assetId) {
        return ResponseEntity.ok(ApiResponse.ok(assetService.listHistory(assetId)));
    }
}
