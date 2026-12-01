package com.logitrack.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/** One GPS point sent by the driver phone (route history). */
@Entity
@Table(name = "location_pings", indexes = @Index(columnList = "shipment_id, recordedAt"))
@Getter
@Setter
public class LocationPing extends BaseEntity {
    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Shipment shipment;
    private double latitude;
    private double longitude;
    private Double speed;
    private Double accuracy;
    private LocalDateTime recordedAt;
}
