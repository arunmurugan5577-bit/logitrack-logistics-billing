package com.logitrack;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** End-to-end API flow: login, quotation, booking, live location, public tracking, invoice, payment, PDF. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class ApiFlowTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private JsonNode body(String s) throws Exception {
        return json.readTree(s);
    }

    @Test
    void fullFlow() throws Exception {
        mvc.perform(get("/api/clients")).andExpect(status().isUnauthorized());

        String login = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"admin123\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String auth = "Bearer " + body(login).get("token").asText();

        long clientId = body(mvc.perform(get("/api/clients").header("Authorization", auth))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get(0).get("id").asLong();

        // Quotation
        String q = mvc.perform(post("/api/quotations").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"client\":{\"id\":" + clientId + "},\"fromPlace\":\"Coimbatore\",\"toPlace\":\"Chennai\","
                                + "\"vehicleRent\":10000,\"labourCharge\":1000,\"materialCost\":500,\"gstPercent\":18,\"taxType\":\"INTRA_STATE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quotationNumber").exists())
                .andExpect(jsonPath("$.grandTotal").value(13570.0))
                .andReturn().getResponse().getContentAsString();
        long quotationId = body(q).get("id").asLong();

        mvc.perform(get("/api/quotations/" + quotationId + "/pdf").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(content().contentType(MediaType.APPLICATION_PDF));

        // Convert to booking
        String s = mvc.perform(post("/api/quotations/" + quotationId + "/convert-to-shipment").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.trackingNumber").exists())
                .andReturn().getResponse().getContentAsString();
        long shipmentId = body(s).get("id").asLong();
        String tracking = body(s).get("trackingNumber").asText();

        // Driver link + GPS
        String token = body(mvc.perform(get("/api/shipments/" + shipmentId + "/driver-link").header("Authorization", auth))
                .andReturn().getResponse().getContentAsString()).get("token").asText();
        mvc.perform(post("/api/driver/" + token + "/start")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_TRANSIT"));
        mvc.perform(post("/api/driver/" + token + "/location").contentType(MediaType.APPLICATION_JSON)
                .content("{\"latitude\":11.5,\"longitude\":77.5,\"speed\":40}")).andExpect(status().isOk());

        // Public tracking (no login)
        mvc.perform(get("/api/public/track/" + tracking.toLowerCase()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentLat").value(11.5))
                .andExpect(jsonPath("$.route.length()").value(1))
                .andExpect(jsonPath("$.events.length()").value(2));

        // Invoice from shipment (uses quotation amounts)
        String template = mvc.perform(get("/api/shipments/" + shipmentId + "/invoice-template").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.transportCharge").value(10000.0))
                .andReturn().getResponse().getContentAsString();
        String inv = mvc.perform(post("/api/invoices").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                        .content(template))
                .andExpect(status().isOk()).andExpect(jsonPath("$.invoiceNumber").exists())
                .andReturn().getResponse().getContentAsString();
        long invoiceId = body(inv).get("id").asLong();
        double total = body(inv).get("grandTotal").asDouble();

        mvc.perform(post("/api/invoices/" + invoiceId + "/payments").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\":1000,\"mode\":\"UPI\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentStatus").value("PARTIAL"))
                .andExpect(jsonPath("$.balanceAmount").value(total - 1000));

        mvc.perform(get("/api/invoices/" + invoiceId + "/pdf").header("Authorization", auth))
                .andExpect(status().isOk());
        mvc.perform(get("/api/dashboard").header("Authorization", auth)).andExpect(status().isOk());
        mvc.perform(get("/api/reports/sales/excel").header("Authorization", auth)).andExpect(status().isOk());
        mvc.perform(get("/api/reports/outstanding").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.rows.length()").value(1));
    }
}
