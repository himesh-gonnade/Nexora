package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfProjectMember;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfProjectMemberRepository extends JpaRepository<WfProjectMember, UUID> {
    List<WfProjectMember> findAllByProjectIdAndActiveTrue(UUID projectId);
    List<WfProjectMember> findAllByCompanyIdAndMembershipIdAndActiveTrue(UUID companyId, UUID membershipId);
    Optional<WfProjectMember> findByProjectIdAndMembershipId(UUID projectId, UUID membershipId);
    boolean existsByProjectIdAndMembershipIdAndActiveTrue(UUID projectId, UUID membershipId);
}
