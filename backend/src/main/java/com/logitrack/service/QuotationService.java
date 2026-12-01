package com.logitrack.service;

import com.logitrack.domain.Enums;
import com.logitrack.domain.Quotation;
import com.logitrack.domain.Shipment;
import com.logitrack.repo.ClientRepository;
import com.logitrack.repo.QuotationRepository;
import com.logitrack.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class QuotationService {
    private final QuotationRepository repo;
    private final ClientRepository clients;
    private final SequenceService sequences;
    private final ShipmentService shipments;

    public QuotationService(QuotationRepository repo, ClientRepository clients,
                            SequenceService sequences, ShipmentService shipments) {
        this.repo = repo;
        this.clients = clients;
        this.sequences = sequences;
        this.shipments = shipments;
    }

    public List<Quotation> list() {
        return repo.findAllByOrderByIdDesc();
    }

    public Quotation get(Long id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound("Quotation"));
    }

    @Transactional
    public Quotation save(Long id, Quotation q) {
        if (q.getClient() == null || q.getClient().getId() == null) throw ApiException.bad("Please select a client");
        q.setClient(clients.findById(q.getClient().getId()).orElseThrow(() -> ApiException.notFound("Client")));
        if (id == null) {
            q.setId(null);
            q.setQuotationNumber(sequences.next("QT"));
            if (q.getStatus() == null) q.setStatus(Enums.QuotationStatus.DRAFT);
        } else {
            Quotation existing = get(id);
            q.setId(id);
            q.setQuotationNumber(existing.getQuotationNumber());
            q.setCreatedAt(existing.getCreatedAt());
            if (q.getStatus() == null) q.setStatus(existing.getStatus());
        }
        if (q.getQuotationDate() == null) q.setQuotationDate(LocalDate.now());
        if (q.getValidUntil() == null) q.setValidUntil(q.getQuotationDate().plusDays(15));
        calculate(q);
        return repo.save(q);
    }

    public static void calculate(Quotation q) {
        BillCalculator.Totals t = BillCalculator.compute(
                List.of(BillCalculator.nz(q.getVehicleRent()), BillCalculator.nz(q.getLabourCharge()),
                        BillCalculator.nz(q.getMaterialCost()), BillCalculator.nz(q.getOtherCharges())),
                q.getDiscount(), q.getGstPercent(), q.getTaxType());
        q.setSubtotal(t.subtotal());
        q.setTaxableAmount(t.taxable());
        q.setCgst(t.cgst());
        q.setSgst(t.sgst());
        q.setIgst(t.igst());
        q.setRoundOff(t.roundOff());
        q.setGrandTotal(t.grandTotal());
    }

    @Transactional
    public Quotation updateStatus(Long id, Enums.QuotationStatus status) {
        Quotation q = get(id);
        q.setStatus(status);
        return repo.save(q);
    }

    @Transactional
    public void delete(Long id) {
        repo.delete(get(id));
    }

    /** Accepted quotation becomes a booking (shipment) with one click. */
    @Transactional
    public Shipment convertToShipment(Long id) {
        Quotation q = get(id);
        if (q.getStatus() == Enums.QuotationStatus.REJECTED) throw ApiException.bad("A rejected quotation cannot be booked");
        Shipment s = new Shipment();
        s.setClient(q.getClient());
        s.setQuotation(q);
        s.setFromPlace(q.getFromPlace());
        s.setToPlace(q.getToPlace());
        s.setMaterialDescription(q.getMaterialDescription());
        s.setPickupDate(LocalDate.now());
        Shipment created = shipments.create(s);
        q.setStatus(Enums.QuotationStatus.CONVERTED);
        repo.save(q);
        return created;
    }
}
