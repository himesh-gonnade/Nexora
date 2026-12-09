package com.enterprise.platform.company;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DepartmentRepository extends JpaRepository<Department, UUID> {
    List<Department> findAllByCompanyId(UUID companyId);
    Optional<Department> findByIdAndCompanyId(UUID id, UUID companyId);
}
