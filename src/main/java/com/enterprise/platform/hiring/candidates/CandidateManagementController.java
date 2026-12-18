package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.ApiResponse;
import com.enterprise.platform.common.PageResponse;
import com.enterprise.platform.hiring.candidates.dto.CandidateDtos.*;
import com.enterprise.platform.modulemanagement.RequiresModule;
import com.enterprise.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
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
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/hiring/candidates")
@RequiredArgsConstructor
@RequiresModule("HIRING")
@Tag(name = "Candidates & Talent Pools", description = "Centralized candidate database, resume parsing, bulk Excel/CSV import, and talent pools")
public class CandidateManagementController {

    private final CandidateManagementService candidateService;

    @GetMapping
    @PreAuthorize("hasAuthority('hiring.candidates.view')")
    @Operation(summary = "Search, filter, sort, and paginate centralized candidates")
    public ResponseEntity<ApiResponse<PageResponse<CandidateDto>>> searchCandidates(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String designation,
            @RequestParam(required = false) String skills,
            @RequestParam(required = false) Double minExperience,
            @RequestParam(required = false) Double maxExperience,
            @RequestParam(required = false) String currentCompany,
            @RequestParam(required = false) Double minCurrentCtc,
            @RequestParam(required = false) Double maxCurrentCtc,
            @RequestParam(required = false) Double minExpectedCtc,
            @RequestParam(required = false) Double maxExpectedCtc,
            @RequestParam(required = false) String noticePeriod,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) String education,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) UUID talentPoolId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(candidateService.searchCandidates(
                page, size, sortBy, sortDir, search, designation, skills,
                minExperience, maxExperience, currentCompany, minCurrentCtc, maxCurrentCtc,
                minExpectedCtc, maxExpectedCtc, noticePeriod, location, education, source, status, talentPoolId)));
    }

    @GetMapping("/export")
    @PreAuthorize("hasAuthority('hiring.candidates.export')")
    @Operation(summary = "Export selected or filtered company candidates as CSV")
    public ResponseEntity<byte[]> exportCandidates(
            @RequestParam(required = false) List<UUID> candidateIds,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String designation,
            @RequestParam(required = false) String skills,
            @RequestParam(required = false) Double minExperience,
            @RequestParam(required = false) Double maxExperience,
            @RequestParam(required = false) String currentCompany,
            @RequestParam(required = false) Double minCurrentCtc,
            @RequestParam(required = false) Double maxCurrentCtc,
            @RequestParam(required = false) Double minExpectedCtc,
            @RequestParam(required = false) Double maxExpectedCtc,
            @RequestParam(required = false) String noticePeriod,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) String education,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) UUID talentPoolId
    ) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"candidates_export.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(candidateService.exportCandidatesCsv(
                        candidateIds, sortBy, sortDir, search, designation, skills,
                        minExperience, maxExperience, currentCompany, minCurrentCtc, maxCurrentCtc,
                        minExpectedCtc, maxExpectedCtc, noticePeriod, location, education, source, status, talentPoolId
                ));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('hiring.candidates.create')")
    @Operation(summary = "Create a centralized candidate profile")
    public ResponseEntity<ApiResponse<CandidateDto>> createCandidate(
            @Valid @RequestBody CreateCandidateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Candidate created", candidateService.createCandidate(request, principal)));
    }

    @GetMapping("/{candidateId}")
    @PreAuthorize("hasAuthority('hiring.candidates.view')")
    @Operation(summary = "Get full candidate profile with experiences, education, skills, resumes, notes, applications, and activity")
    public ResponseEntity<ApiResponse<CandidateDetailDto>> getCandidateDetail(@PathVariable UUID candidateId) {
        return ResponseEntity.ok(ApiResponse.ok(candidateService.getCandidateDetail(candidateId)));
    }

    @PutMapping("/{candidateId}")
    @PreAuthorize("hasAuthority('hiring.candidates.edit')")
    @Operation(summary = "Update a centralized candidate profile")
    public ResponseEntity<ApiResponse<CandidateDto>> updateCandidate(
            @PathVariable UUID candidateId,
            @Valid @RequestBody CreateCandidateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Candidate updated", candidateService.updateCandidate(candidateId, request, principal)));
    }

    @PostMapping("/{candidateId}/archive")
    @PreAuthorize("hasAuthority('hiring.candidates.delete')")
    @Operation(summary = "Archive a candidate record")
    public ResponseEntity<ApiResponse<CandidateDto>> archiveCandidate(
            @PathVariable UUID candidateId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Candidate deleted", candidateService.archiveCandidate(candidateId, principal)));
    }

    @DeleteMapping("/{candidateId}")
    @PreAuthorize("hasAuthority('hiring.candidates.delete')")
    @Operation(summary = "Soft delete a candidate record")
    public ResponseEntity<ApiResponse<CandidateDto>> deleteCandidate(
            @PathVariable UUID candidateId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Candidate deleted", candidateService.archiveCandidate(candidateId, principal)));
    }

    @PatchMapping("/{candidateId}/status")
    @PreAuthorize("hasAuthority('hiring.candidates.edit')")
    @Operation(summary = "Update candidate recruitment status")
    public ResponseEntity<ApiResponse<CandidateDto>> updateCandidateStatus(
            @PathVariable UUID candidateId,
            @Valid @RequestBody UpdateCandidateStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Candidate status updated",
                candidateService.updateCandidateStatus(candidateId, request.getRecruitmentStatus(), principal)));
    }

    @GetMapping("/field-definitions")
    @PreAuthorize("hasAuthority('hiring.candidates.view')")
    @Operation(summary = "List configured candidate custom field definitions")
    public ResponseEntity<ApiResponse<List<CandidateFieldDefinitionDto>>> listFieldDefinitions() {
        return ResponseEntity.ok(ApiResponse.ok(candidateService.listFieldDefinitions()));
    }

    @PostMapping("/field-definitions")
    @PreAuthorize("hasAuthority('hiring.candidates.edit')")
    @Operation(summary = "Create a new candidate custom field definition")
    public ResponseEntity<ApiResponse<CandidateFieldDefinitionDto>> createFieldDefinition(
            @Valid @RequestBody SaveCandidateFieldDefinitionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Custom field created", candidateService.createFieldDefinition(request, principal)));
    }

    @PutMapping("/field-definitions/{fieldId}")
    @PreAuthorize("hasAuthority('hiring.candidates.edit')")
    @Operation(summary = "Update a candidate custom field definition")
    public ResponseEntity<ApiResponse<CandidateFieldDefinitionDto>> updateFieldDefinition(
            @PathVariable UUID fieldId,
            @Valid @RequestBody SaveCandidateFieldDefinitionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Custom field updated",
                candidateService.updateFieldDefinition(fieldId, request, principal)));
    }

    @DeleteMapping("/field-definitions/{fieldId}")
    @PreAuthorize("hasAuthority('hiring.candidates.edit')")
    @Operation(summary = "Delete a candidate custom field definition (preserves historical data)")
    public ResponseEntity<ApiResponse<Void>> deleteFieldDefinition(
            @PathVariable UUID fieldId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        candidateService.deleteFieldDefinition(fieldId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Custom field removed", null));
    }

    @GetMapping("/table-config")
    @PreAuthorize("hasAuthority('hiring.candidates.view')")
    @Operation(summary = "Get current HR user's candidate table configuration")
    public ResponseEntity<ApiResponse<List<CandidateTableColumnDto>>> getTableConfig(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(candidateService.getTableConfig(principal)));
    }

    @PutMapping("/table-config")
    @PreAuthorize("hasAuthority('hiring.candidates.view')")
    @Operation(summary = "Save current HR user's candidate table configuration")
    public ResponseEntity<ApiResponse<List<CandidateTableColumnDto>>> saveTableConfig(
            @Valid @RequestBody SaveCandidateTableConfigRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Table configuration saved",
                candidateService.saveTableConfig(request, principal)));
    }

    @PostMapping("/bulk-assign")
    @PreAuthorize("hasAuthority('hiring.candidates.assign')")
    @Operation(summary = "Bulk assign a recruiter to selected candidates")
    public ResponseEntity<ApiResponse<Void>> bulkAssign(
            @Valid @RequestBody BulkAssignRecruiterRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        candidateService.bulkAssignRecruiter(request, principal);
        return ResponseEntity.ok(ApiResponse.ok("Recruiter assigned to selected candidates", null));
    }

    @PostMapping(value = "/{candidateId}/resumes", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('hiring.candidates.upload_resume')")
    @Operation(summary = "Upload or replace a candidate resume")
    public ResponseEntity<ApiResponse<CandidateResumeDto>> uploadResume(
            @PathVariable UUID candidateId,
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Resume uploaded", candidateService.uploadCandidateResume(candidateId, file, principal)));
    }

    @GetMapping("/resumes/{resumeId}/download")
    @PreAuthorize("hasAuthority('hiring.candidates.view')")
    @Operation(summary = "Download a candidate resume securely")
    public ResponseEntity<byte[]> downloadResume(@PathVariable UUID resumeId) {
        CandidateResume resume = candidateService.downloadResume(resumeId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + resume.getFileName().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(resume.getContentType() != null ? resume.getContentType() : "application/octet-stream"))
                .body(resume.getFileData());
    }

    @GetMapping("/resumes/{resumeId}/view")
    @PreAuthorize("hasAuthority('hiring.candidates.view')")
    @Operation(summary = "Preview a candidate resume inline")
    public ResponseEntity<byte[]> viewResume(@PathVariable UUID resumeId) {
        CandidateResume resume = candidateService.downloadResume(resumeId);
        String contentType = resume.getContentType();
        if (contentType == null || contentType.isBlank() || "application/octet-stream".equalsIgnoreCase(contentType)) {
            if (resume.getFileName() != null && resume.getFileName().toLowerCase().endsWith(".pdf")) {
                contentType = "application/pdf";
            } else {
                contentType = "application/octet-stream";
            }
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + resume.getFileName().replace("\"", "") + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(resume.getFileData());
    }

    @PostMapping("/{candidateId}/notes")
    @PreAuthorize("hasAuthority('hiring.candidates.edit')")
    public ResponseEntity<ApiResponse<CandidateNoteDto>> addNote(
            @PathVariable UUID candidateId,
            @Valid @RequestBody AddNoteRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Note added", candidateService.addNote(candidateId, request.getNoteText(), principal)));
    }

    @PostMapping("/{candidateId}/tags")
    @PreAuthorize("hasAuthority('hiring.candidates.edit')")
    public ResponseEntity<ApiResponse<List<String>>> addTag(
            @PathVariable UUID candidateId,
            @Valid @RequestBody AddTagRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Tag added", candidateService.addTag(candidateId, request.getTagName(), principal)));
    }

    @PostMapping("/{candidateId}/associate-job")
    @PreAuthorize("hasAuthority('hiring.candidates.associate_job')")
    @Operation(summary = "Associate an existing centralized candidate with a job opening in ATS")
    public ResponseEntity<ApiResponse<CandidateApplicationSummaryDto>> associateWithJob(
            @PathVariable UUID candidateId,
            @Valid @RequestBody AssociateJobRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Candidate associated with job opening", candidateService.associateWithJob(candidateId, request, principal)));
    }

    // =========================================================================
    // Talent Pools & AI Talent Pool Matching
    // =========================================================================

    @GetMapping("/talent-pools")
    @PreAuthorize("hasAuthority('hiring.candidates.view')")
    public ResponseEntity<ApiResponse<List<TalentPoolDto>>> listTalentPools() {
        return ResponseEntity.ok(ApiResponse.ok(candidateService.listTalentPools()));
    }

    @PostMapping("/talent-pools")
    @PreAuthorize("hasAuthority('hiring.candidates.talent_pools')")
    public ResponseEntity<ApiResponse<TalentPoolDto>> createTalentPool(
            @Valid @RequestBody CreateTalentPoolRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Talent pool created", candidateService.createTalentPool(request, principal)));
    }

    @PostMapping("/talent-pools/{poolId}/candidates/{candidateId}")
    @PreAuthorize("hasAuthority('hiring.candidates.talent_pools')")
    public ResponseEntity<ApiResponse<Void>> addCandidateToPool(
            @PathVariable UUID poolId,
            @PathVariable UUID candidateId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        candidateService.addCandidateToPool(poolId, candidateId, principal);
        return ResponseEntity.ok(ApiResponse.ok("Candidate added to talent pool", null));
    }

    @DeleteMapping("/talent-pools/{poolId}/candidates/{candidateId}")
    @PreAuthorize("hasAuthority('hiring.candidates.talent_pools')")
    public ResponseEntity<ApiResponse<Void>> removeCandidateFromPool(
            @PathVariable UUID poolId,
            @PathVariable UUID candidateId
    ) {
        candidateService.removeCandidateFromPool(poolId, candidateId);
        return ResponseEntity.ok(ApiResponse.ok("Candidate removed from talent pool", null));
    }

    @PostMapping("/talent-pool-match")
    @PreAuthorize("hasAnyAuthority('hiring.candidates.view', 'hiring.matching.run')")
    @Operation(summary = "Analyze centralized/talent pool candidates against a job opening using AI matching")
    public ResponseEntity<ApiResponse<List<TalentPoolMatchResultDto>>> analyzeTalentPoolForJob(
            @RequestParam UUID jobId,
            @RequestParam(required = false) UUID talentPoolId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(candidateService.analyzeTalentPoolForJob(jobId, talentPoolId)));
    }

    // =========================================================================
    // Bulk Import (Excel / CSV)
    // =========================================================================

    @GetMapping("/import/template")
    @PreAuthorize("hasAuthority('hiring.candidates.import')")
    public ResponseEntity<byte[]> downloadImportTemplate(@RequestParam(defaultValue = "csv") String format) {
        if ("xlsx".equalsIgnoreCase(format)) {
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"candidates_import_template.xlsx\"")
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(TabularFileHelper.generateSampleXlsx());
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"candidates_import_template.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(TabularFileHelper.generateSampleCsv());
    }

    @PostMapping(value = "/import/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('hiring.candidates.import')")
    public ResponseEntity<ApiResponse<ImportUploadResponse>> uploadImportFile(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("File parsed", candidateService.uploadImportFile(file, principal)));
    }

    @PostMapping("/import/{importJobId}/validate")
    @PreAuthorize("hasAuthority('hiring.candidates.import')")
    public ResponseEntity<ApiResponse<ImportPreviewResponse>> validateImport(
            @PathVariable UUID importJobId,
            @Valid @RequestBody ImportColumnMappingRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(candidateService.validateImportWithMapping(importJobId, request)));
    }

    @PutMapping("/import/{importJobId}/rows/{rowId}")
    @PreAuthorize("hasAuthority('hiring.candidates.import')")
    public ResponseEntity<ApiResponse<ImportPreviewResponse>> updateImportRow(
            @PathVariable UUID importJobId,
            @PathVariable UUID rowId,
            @Valid @RequestBody UpdateImportRowRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Row updated and re-validated", candidateService.updateImportRow(importJobId, rowId, request)));
    }

    @PostMapping("/import/{importJobId}/execute")
    @PreAuthorize("hasAuthority('hiring.candidates.import')")
    public ResponseEntity<ApiResponse<ImportSummaryResponse>> executeImport(
            @PathVariable UUID importJobId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Bulk import completed", candidateService.executeImport(importJobId, principal)));
    }

    @GetMapping("/import/{importJobId}/errors")
    @PreAuthorize("hasAuthority('hiring.candidates.import')")
    public ResponseEntity<byte[]> downloadImportErrors(@PathVariable UUID importJobId) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"import_error_report.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(candidateService.downloadImportErrorReport(importJobId));
    }

    @GetMapping("/import/history")
    @PreAuthorize("hasAuthority('hiring.candidates.import')")
    public ResponseEntity<ApiResponse<List<ImportJobDto>>> listImportHistory() {
        return ResponseEntity.ok(ApiResponse.ok(candidateService.listImportHistory()));
    }
}
