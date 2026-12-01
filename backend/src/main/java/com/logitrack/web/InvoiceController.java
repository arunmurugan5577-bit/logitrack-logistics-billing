package com.logitrack.web;

import com.logitrack.domain.Invoice;
import com.logitrack.domain.Payment;
import com.logitrack.dto.Dtos.PaymentRequest;
import com.logitrack.service.InvoiceService;
import com.logitrack.service.PdfService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/invoices")
public class InvoiceController {
    private final InvoiceService service;
    private final PdfService pdf;

    public InvoiceController(InvoiceService service, PdfService pdf) {
        this.service = service;
        this.pdf = pdf;
    }

    @GetMapping
    public List<Invoice> list() {
        return service.list();
    }

    @GetMapping("/template")
    public Invoice blankTemplate() {
        return service.template(null, null);
    }

    @GetMapping("/{id}")
    public Invoice get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    public Invoice create(@RequestBody Invoice inv) {
        return service.save(null, inv);
    }

    @PutMapping("/{id}")
    public Invoice update(@PathVariable Long id, @RequestBody Invoice inv) {
        return service.save(id, inv);
    }

    @PostMapping("/calculate")
    public Invoice calculate(@RequestBody Invoice inv) {
        InvoiceService.calculate(inv);
        return inv;
    }

    @PostMapping("/{id}/cancel")
    public Invoice cancel(@PathVariable Long id) {
        return service.cancel(id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/payments")
    public List<Payment> payments(@PathVariable Long id) {
        return service.payments(id);
    }

    @PostMapping("/{id}/payments")
    public Invoice addPayment(@PathVariable Long id, @Valid @RequestBody PaymentRequest req) {
        return service.addPayment(id, req);
    }

    @DeleteMapping("/{id}/payments/{paymentId}")
    public Invoice deletePayment(@PathVariable Long id, @PathVariable Long paymentId) {
        return service.deletePayment(id, paymentId);
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> pdf(@PathVariable Long id) {
        Invoice i = service.get(id);
        return Downloads.pdf(pdf.invoice(i), i.getInvoiceNumber() + ".pdf");
    }
}
