package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfSalaryStructureVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WfSalaryStructureVersionRepository extends JpaRepository<WfSalaryStructureVersion, UUID> {
    List<WfSalaryStructureVersion> findAllByStructureIdOrderByVersionNumberDesc(UUID structureId);
}
