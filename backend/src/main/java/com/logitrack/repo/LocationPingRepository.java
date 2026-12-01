package com.logitrack.repo;

import com.logitrack.domain.LocationPing;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LocationPingRepository extends JpaRepository<LocationPing, Long> {
    List<LocationPing> findByShipmentIdOrderByRecordedAtAsc(Long shipmentId);
}
