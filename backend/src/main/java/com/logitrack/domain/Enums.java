package com.logitrack.domain;

/** Holder for small enums shared across the domain. */
public final class Enums {
    private Enums() {}

    public enum Role { ADMIN, STAFF }

    public enum QuotationStatus { DRAFT, SENT, ACCEPTED, REJECTED, CONVERTED }

    public enum ShipmentStatus { BOOKED, PACKED, LOADED, IN_TRANSIT, UNLOADED, DELIVERED, CANCELLED }

    /** INTRA_STATE = CGST + SGST, INTER_STATE = IGST, NONE = no tax. */
    public enum TaxType { INTRA_STATE, INTER_STATE, NONE }

    public enum PaymentStatus { UNPAID, PARTIAL, PAID }

    public enum PaymentMode { CASH, UPI, BANK_TRANSFER, CHEQUE, CARD }
}
