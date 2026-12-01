package com.logitrack.web;

import com.logitrack.domain.Enums;
import com.logitrack.domain.Invoice;
import com.logitrack.domain.Quotation;
import com.logitrack.domain.Shipment;
import com.logitrack.service.InvoiceService;
import com.logitrack.service.PdfService;
import com.logitrack.service.QuotationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/quotations")
public class QuotationController {
    private final QuotationService service;
    private final InvoiceService invoices;
    private final PdfService pdf;

    public QuotationController(QuotationService service, InvoiceService invoices, PdfService pdf) {
        this.service = service;
        this.invoices = invoices;
        this.pdf = pdf;
    }

    @GetMapping
    public List<Quotation> list() {
        return service.list();
    }

    @GetMapping("/{id}")
    public Quotation get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    public Quotation create(@RequestBody Quotation q) {
        return service.save(null, q);
    }

    @PutMapping("/{id}")
    public Quotation update(@PathVariable Long id, @RequestBody Quotation q) {
        return service.save(id, q);
    }

    @PatchMapping("/{id}/status")
    public Quotation status(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return service.updateStatus(id, Enums.QuotationStatus.valueOf(body.get("status")));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    /** Live preview of totals while the user types (nothing is saved). */
    @PostMapping("/calculate")
    public Quotation calculate(@RequestBody Quotation q) {
        QuotationService.calculate(q);
        return q;
    }

    @PostMapping("/{id}/convert-to-shipment")
    public Shipment convert(@PathVariable Long id) {
        return service.convertToShipment(id);
    }

    @GetMapping("/{id}/invoice-template")
    public Invoice invoiceTemplate(@PathVariable Long id) {
        return invoices.template(null, id);
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> pdf(@PathVariable Long id) {
        Quotation q = service.get(id);
        return Downloads.pdf(pdf.quotation(q), q.getQuotationNumber() + ".pdf");
    }
}
