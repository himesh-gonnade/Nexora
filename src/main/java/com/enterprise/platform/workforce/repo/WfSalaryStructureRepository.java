package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfSalaryStructure;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfSalaryStructureRepository extends JpaRepository<WfSalaryStructure, UUID> {
    List<WfSalaryStructure> findAllByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<WfSalaryStructure> findByIdAndCompanyId(UUID id, UUID companyId);
}
