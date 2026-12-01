package com.logitrack.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

/** Running counter per document type and year, e.g. INV-2026-0001. */
@Entity
@Table(name = "document_sequences", uniqueConstraints = @UniqueConstraint(columnNames = {"prefix", "seqYear"}))
@Getter
@Setter
public class DocumentSequence {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String prefix;
    private int seqYear;
    private long lastValue;
}
