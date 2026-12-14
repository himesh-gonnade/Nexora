package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfProject;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfProjectRepository extends JpaRepository<WfProject, UUID> {
    List<WfProject> findAllByCompanyIdAndArchivedFalseOrderByCreatedAtDesc(UUID companyId);
    List<WfProject> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<WfProject> findAllByCompanyIdAndManagerUserIdAndArchivedFalseOrderByCreatedAtDesc(UUID companyId, UUID managerUserId);
    Optional<WfProject> findByIdAndCompanyId(UUID id, UUID companyId);
}
