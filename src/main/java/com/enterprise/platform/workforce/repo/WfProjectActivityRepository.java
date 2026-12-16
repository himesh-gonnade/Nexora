package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfProjectActivity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WfProjectActivityRepository extends JpaRepository<WfProjectActivity, UUID> {
    List<WfProjectActivity> findAllByCompanyIdAndProjectIdOrderByCreatedAtDesc(UUID companyId, UUID projectId);
}
