package com.logitrack.service;

import com.logitrack.domain.*;
import com.logitrack.dto.Dtos.PaymentRequest;
import com.logitrack.repo.*;
import com.logitrack.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
public class InvoiceService {
    private final InvoiceRepository repo;
    private final PaymentRepository payments;
    private final ClientRepository clients;
    private final ShipmentRepository shipments;
    private final QuotationRepository quotations;
    private final ChargeRateRepository rates;
    private final SettingsService settings;
    private final SequenceService sequences;

    public InvoiceService(InvoiceRepository repo, PaymentRepository payments, ClientRepository clients,
                          ShipmentRepository shipments, QuotationRepository quotations, ChargeRateRepository rates,
                          SettingsService settings, SequenceService sequences) {
        this.repo = repo;
        this.payments = payments;
        this.clients = clients;
        this.shipments = shipments;
        this.quotations = quotations;
        this.rates = rates;
        this.settings = settings;
        this.sequences = sequences;
    }

    public List<Invoice> list() {
        return repo.findAllByOrderByIdDesc();
    }

    public Invoice get(Long id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound("Invoice"));
    }

    @Transactional
    public Invoice save(Long id, Invoice inv) {
        if (inv.getClient() == null || inv.getClient().getId() == null) throw ApiException.bad("Please select a client");
        inv.setClient(clients.findById(inv.getClient().getId()).orElseThrow(() -> ApiException.notFound("Client")));
        inv.setShipment(inv.getShipment() != null && inv.getShipment().getId() != null
                ? shipments.findById(inv.getShipment().getId()).orElse(null) : null);
        inv.setQuotation(inv.getQuotation() != null && inv.getQuotation().getId() != null
                ? quotations.findById(inv.getQuotation().getId()).orElse(null) : null);
        if (id == null) {
            inv.setId(null);
            inv.setInvoiceNumber(sequences.next("INV"));
            inv.setCancelled(false);
        } else {
            Invoice existing = get(id);
            if (existing.isCancelled()) throw ApiException.bad("A cancelled invoice cannot be edited");
            inv.setId(id);
            inv.setInvoiceNumber(existing.getInvoiceNumber());
            inv.setCreatedAt(existing.getCreatedAt());
            inv.setCancelled(existing.isCancelled());
        }
        if (inv.getInvoiceDate() == null) inv.setInvoiceDate(LocalDate.now());
        if (inv.getDueDate() == null) inv.setDueDate(inv.getInvoiceDate().plusDays(15));
        calculate(inv);
        applyPayments(inv, id == null ? BigDecimal.ZERO : paidTotal(id));
        return repo.save(inv);
    }

    public static void calculate(Invoice i) {
        BillCalculator.Totals t = BillCalculator.compute(List.of(
                        BillCalculator.nz(i.getPackingCharge()), BillCalculator.nz(i.getLoadingCharge()),
                        BillCalculator.nz(i.getUnloadingCharge()), BillCalculator.nz(i.getTransportCharge()),
                        BillCalculator.nz(i.getTrackingCharge()), BillCalculator.nz(i.getLabourCharge()),
                        BillCalculator.nz(i.getMaterialCost()), BillCalculator.nz(i.getOtherCharges())),
                i.getDiscount(), i.getGstPercent(), i.getTaxType());
        i.setSubtotal(t.subtotal());
        i.setTaxableAmount(t.taxable());
        i.setCgst(t.cgst());
        i.setSgst(t.sgst());
        i.setIgst(t.igst());
        i.setRoundOff(t.roundOff());
        i.setGrandTotal(t.grandTotal());
    }

    private BigDecimal paidTotal(Long invoiceId) {
        return payments.findByInvoiceIdOrderByPaymentDateAscIdAsc(invoiceId).stream()
                .map(Payment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private void applyPayments(Invoice inv, BigDecimal paid) {
        inv.setPaidAmount(paid);
        BigDecimal balance = inv.getGrandTotal().subtract(paid);
        inv.setBalanceAmount(balance.signum() < 0 ? BigDecimal.ZERO : balance);
        if (paid.signum() == 0) inv.setPaymentStatus(Enums.PaymentStatus.UNPAID);
        else if (balance.signum() <= 0) inv.setPaymentStatus(Enums.PaymentStatus.PAID);
        else inv.setPaymentStatus(Enums.PaymentStatus.PARTIAL);
    }

    private BigDecimal rate(String code) {
        return rates.findByCodeIgnoreCase(code).map(ChargeRate::getDefaultAmount).orElse(BigDecimal.ZERO);
    }

    /** Builds an unsaved invoice pre-filled from defaults, the shipment and its quotation. */
    public Invoice template(Long shipmentId, Long quotationId) {
        Invoice inv = new Invoice();
        inv.setInvoiceDate(LocalDate.now());
        inv.setDueDate(LocalDate.now().plusDays(15));
        inv.setGstPercent(settings.get().getDefaultGstPercent());
        inv.setTaxType(Enums.TaxType.INTRA_STATE);
        inv.setPackingCharge(rate("PACKING"));
        inv.setLoadingCharge(rate("LOADING"));
        inv.setUnloadingCharge(rate("UNLOADING"));
        inv.setTrackingCharge(rate("TRACKING"));
        inv.setTransportCharge(rate("TRANSPORT"));

        Quotation q = null;
        if (shipmentId != null) {
            Shipment s = shipments.findById(shipmentId).orElseThrow(() -> ApiException.notFound("Shipment"));
            inv.setShipment(s);
            inv.setClient(s.getClient());
            inv.setFromPlace(s.getFromPlace());
            inv.setToPlace(s.getToPlace());
            inv.setVehicleNumber(s.getVehicle() != null ? s.getVehicle().getVehicleNumber() : null);
            inv.setMaterialDescription(s.getMaterialDescription());
            inv.setQuantity(s.getQuantity());
            inv.setWeight(s.getWeight());
            if (s.getVehicle() != null && BillCalculator.nz(s.getVehicle().getDefaultRent()).signum() > 0) {
                inv.setTransportCharge(s.getVehicle().getDefaultRent());
            }
            q = s.getQuotation();
        }
        if (q == null && quotationId != null) {
            q = quotations.findById(quotationId).orElseThrow(() -> ApiException.notFound("Quotation"));
        }
        if (q != null) {
            inv.setQuotation(q);
            if (inv.getClient() == null) inv.setClient(q.getClient());
            if (inv.getFromPlace() == null) inv.setFromPlace(q.getFromPlace());
            if (inv.getToPlace() == null) inv.setToPlace(q.getToPlace());
            if (inv.getMaterialDescription() == null) inv.setMaterialDescription(q.getMaterialDescription());
            inv.setTransportCharge(q.getVehicleRent());
            inv.setLabourCharge(q.getLabourCharge());
            inv.setMaterialCost(q.getMaterialCost());
            inv.setOtherChargesLabel(q.getOtherChargesLabel());
            inv.setOtherCharges(q.getOtherCharges());
            inv.setDiscount(q.getDiscount());
            inv.setGstPercent(q.getGstPercent());
            inv.setTaxType(q.getTaxType());
        }
        calculate(inv);
        applyPayments(inv, BigDecimal.ZERO);
        return inv;
    }

    public List<Payment> payments(Long invoiceId) {
        return payments.findByInvoiceIdOrderByPaymentDateAscIdAsc(invoiceId);
    }

    @Transactional
    public Invoice addPayment(Long invoiceId, PaymentRequest req) {
        Invoice inv = get(invoiceId);
        if (inv.isCancelled()) throw ApiException.bad("Invoice is cancelled");
        if (req.amount().compareTo(inv.getBalanceAmount()) > 0) {
            throw ApiException.bad("Amount is more than the balance due (" + inv.getBalanceAmount() + ")");
        }
        Payment p = new Payment();
        p.setInvoice(inv);
        p.setAmount(req.amount());
        p.setPaymentDate(req.paymentDate() != null ? req.paymentDate() : LocalDate.now());
        p.setMode(req.mode() != null ? req.mode() : Enums.PaymentMode.CASH);
        p.setReference(req.reference());
        p.setRemarks(req.remarks());
        payments.save(p);
        applyPayments(inv, paidTotal(invoiceId));
        return repo.save(inv);
    }

    @Transactional
    public Invoice deletePayment(Long invoiceId, Long paymentId) {
        Payment p = payments.findById(paymentId).orElseThrow(() -> ApiException.notFound("Payment"));
        if (!p.getInvoice().getId().equals(invoiceId)) throw ApiException.bad("Payment does not belong to this invoice");
        payments.delete(p);
        payments.flush();
        Invoice inv = get(invoiceId);
        applyPayments(inv, paidTotal(invoiceId));
        return repo.save(inv);
    }

    @Transactional
    public Invoice cancel(Long id) {
        Invoice inv = get(id);
        inv.setCancelled(true);
        return repo.save(inv);
    }

    @Transactional
    public void delete(Long id) {
        Invoice inv = get(id);
        if (!payments(id).isEmpty()) throw ApiException.bad("Invoice has payments. Delete the payments or cancel the invoice instead.");
        repo.delete(inv);
    }
}
