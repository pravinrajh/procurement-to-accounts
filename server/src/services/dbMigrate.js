import pool from '../config/db.js';

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS po_letterhead_masters (
    id INT AUTO_INCREMENT PRIMARY KEY,
    po_type ENUM('short_po', 'long_po', 'short_wo', 'long_wo') NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL DEFAULT 'Purchase Order',
    letterhead_header LONGTEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS po_letterhead_clauses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    master_id INT NOT NULL,
    section_type ENUM('terms', 'annexure') NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    terms_header VARCHAR(255) NOT NULL,
    terms_description LONGTEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (master_id) REFERENCES po_letterhead_masters(id) ON DELETE CASCADE,
    INDEX idx_letterhead_section (master_id, section_type, sort_order)
  )`,
  `ALTER TABLE purchase_orders ADD COLUMN po_type ENUM('short_po', 'long_po', 'short_wo', 'long_wo') NOT NULL DEFAULT 'short_po'`,
  `ALTER TABLE po_letterhead_masters MODIFY COLUMN po_type ENUM('short_po', 'long_po', 'short_wo', 'long_wo') NOT NULL`,
  `ALTER TABLE purchase_orders MODIFY COLUMN po_type ENUM('short_po', 'long_po', 'short_wo', 'long_wo') NOT NULL DEFAULT 'short_po'`,
  `ALTER TABLE purchase_orders ADD COLUMN letterhead_header LONGTEXT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN terms_clauses JSON NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN annexure_clauses JSON NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN signature_image_path VARCHAR(500) NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN signature_dsc_json JSON NULL`,
  `CREATE TABLE IF NOT EXISTS user_signatures (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    label VARCHAR(100) NULL,
    image_path VARCHAR(500) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_signatures_user (user_id)
  )`,
  `ALTER TABLE purchase_requests ADD COLUMN vendor_selection ENUM('own', 'scm') NOT NULL DEFAULT 'scm'`,

  `CREATE TABLE IF NOT EXISTS rfq_bundles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    primary_pr_id INT NOT NULL,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_rfq_bundles_primary (primary_pr_id)
  )`,
  `CREATE TABLE IF NOT EXISTS rfq_bundle_members (
    bundle_id INT NOT NULL,
    pr_id INT NOT NULL,
    is_primary TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (bundle_id, pr_id),
    UNIQUE KEY uq_rfq_bundle_member_pr (pr_id),
    INDEX idx_rfq_bundle_members_bundle (bundle_id)
  )`,
  `ALTER TABLE rfq_configs ADD COLUMN requester_submitted_at TIMESTAMP NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN reference_po_number VARCHAR(30) NULL`,
  `ALTER TABLE purchase_orders MODIFY COLUMN reference_po_number VARCHAR(40) NULL`,
  `ALTER TABLE po_letterhead_masters ADD COLUMN entity VARCHAR(255) NULL`,
  `ALTER TABLE po_letterhead_masters ADD COLUMN header_logo LONGTEXT NULL`,
  `ALTER TABLE po_letterhead_masters ADD COLUMN footer_logo LONGTEXT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN entity VARCHAR(255) NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN header_logo LONGTEXT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN footer_logo LONGTEXT NULL`,
  `ALTER TABLE po_letterhead_clauses MODIFY COLUMN terms_header TEXT NOT NULL`,
  `ALTER TABLE po_line_items ADD COLUMN tax_percentage DECIMAL(6, 2) NOT NULL DEFAULT 18`,
  `CREATE TABLE IF NOT EXISTS letterhead_branding (
    id INT PRIMARY KEY,
    entity VARCHAR(255) NULL,
    header_logo LONGTEXT NULL,
    footer_logo LONGTEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS letterhead_masters (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    entity VARCHAR(255) NULL,
    header_logo LONGTEXT NULL,
    footer_logo LONGTEXT NULL,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_letterhead_status (status),
    INDEX idx_letterhead_name (name)
  )`,
  `ALTER TABLE purchase_orders ADD COLUMN letterhead_id INT NULL`,
  `CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    request_type ENUM('Capex', 'Opex', 'Service', 'All') NOT NULL DEFAULT 'All',
    description TEXT NULL,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category_status (status),
    INDEX idx_category_request_type (request_type)
  )`,
  `CREATE TABLE IF NOT EXISTS items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    description TEXT NULL,
    category_id INT NULL,
    unit VARCHAR(50) NOT NULL DEFAULT 'Nos',
    hsn_code VARCHAR(20) NULL,
    gst_percentage DECIMAL(5, 2) NOT NULL DEFAULT 18,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    INDEX idx_item_status (status),
    INDEX idx_item_category (category_id)
  )`,
  `ALTER TABLE items ADD COLUMN hsn_code VARCHAR(20) NULL`,
  `ALTER TABLE items ADD COLUMN gst_percentage DECIMAL(5, 2) NOT NULL DEFAULT 18`,
  `CREATE TABLE IF NOT EXISTS entity_masters (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL UNIQUE,
    cost_center VARCHAR(100) NOT NULL,
    description TEXT NULL,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_entity_status (status),
    INDEX idx_entity_cost_center (cost_center)
  )`,
  `ALTER TABLE departments ADD COLUMN code VARCHAR(50) NULL`,
  `ALTER TABLE departments ADD COLUMN description TEXT NULL`,
  `ALTER TABLE departments ADD COLUMN status ENUM('active', 'inactive') NOT NULL DEFAULT 'active'`,
  `ALTER TABLE departments ADD COLUMN updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`,
  `ALTER TABLE entity_masters ADD COLUMN code VARCHAR(20) NULL`,
  `CREATE TABLE IF NOT EXISTS entity_locations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    entity_id INT NOT NULL,
    location VARCHAR(255) NOT NULL,
    gst_no VARCHAR(50) NULL,
    footer_logo LONGTEXT NULL,
    billing_address TEXT NULL,
    site_address TEXT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_entity_loc_entity (entity_id),
    CONSTRAINT fk_entity_locations_entity
      FOREIGN KEY (entity_id) REFERENCES entity_masters(id) ON DELETE CASCADE
  )`,
  `ALTER TABLE letterhead_masters ADD COLUMN location VARCHAR(255) NULL`,
  `ALTER TABLE letterhead_masters ADD COLUMN gst_no VARCHAR(50) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN currency VARCHAR(3) NOT NULL DEFAULT 'INR'`,
  `ALTER TABLE purchase_orders ADD COLUMN currency VARCHAR(3) NOT NULL DEFAULT 'INR'`,
  `CREATE TABLE IF NOT EXISTS letterhead_locations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    letterhead_id INT NOT NULL,
    location VARCHAR(255) NOT NULL,
    gst_no VARCHAR(50) NULL,
    footer_logo LONGTEXT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_lh_loc_letterhead (letterhead_id),
    CONSTRAINT fk_letterhead_locations_master
      FOREIGN KEY (letterhead_id) REFERENCES letterhead_masters(id) ON DELETE CASCADE
  )`,
  `ALTER TABLE purchase_requests ADD COLUMN entity_id INT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN entity_id INT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN approval_manager_id INT NULL`,
  `ALTER TABLE purchase_requests MODIFY COLUMN pr_number VARCHAR(40) NOT NULL`,
  `ALTER TABLE purchase_orders MODIFY COLUMN po_number VARCHAR(40) NOT NULL`,
  `CREATE TABLE IF NOT EXISTS document_number_sequences (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doc_type ENUM('PR', 'PO') NOT NULL,
    entity_id INT NOT NULL,
    fy_label VARCHAR(10) NOT NULL,
    last_seq INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_doc_entity_fy (doc_type, entity_id, fy_label),
    INDEX idx_doc_seq_entity (entity_id)
  )`,
  `ALTER TABLE vendor_documents MODIFY COLUMN doc_type ENUM('gst', 'pan', 'cheque', 'msme', 'kyc', 'msme_declaration') NOT NULL`,
  // Bulk "All documents" uploads use other__* keys; typed KYC slots stay the same
  `ALTER TABLE vendor_documents MODIFY COLUMN doc_type VARCHAR(120) NOT NULL`,
  // Persist vendor KYC/GST/PAN files in DB — Cloud Run disk is ephemeral
  `ALTER TABLE vendor_documents ADD COLUMN file_data LONGBLOB NULL`,
  `ALTER TABLE purchase_orders MODIFY COLUMN status ENUM(
    'draft', 'imported', 'pending_approval', 'pending_buyer_verify', 'approved', 'rejected',
    'sent_to_vendor', 'awaiting_grn', 'grn_completed', 'invoice_entry',
    'pending_accounts_approval', 'approved_for_payment', 'paid', 'cancelled'
  ) DEFAULT 'draft'`,
  // Excel / historical PO import may not link to a PR
  `ALTER TABLE purchase_orders MODIFY COLUMN pr_id INT NULL`,
  `ALTER TABLE purchase_orders MODIFY COLUMN incoterms VARCHAR(255) DEFAULT 'DDP'`,
  `ALTER TABLE purchase_orders MODIFY COLUMN payment_terms TEXT`,
  `ALTER TABLE purchase_orders ADD COLUMN po_terms_details JSON NULL`,
  `ALTER TABLE po_line_items ADD COLUMN discount DECIMAL(15, 2) NOT NULL DEFAULT 0`,
  `ALTER TABLE po_line_items MODIFY COLUMN discount DECIMAL(15, 2) NOT NULL DEFAULT 0`,
  `ALTER TABLE po_line_items MODIFY COLUMN description TEXT NOT NULL`,
  `ALTER TABLE po_line_items ADD COLUMN item_name VARCHAR(255) NULL`,
  `ALTER TABLE po_line_items ADD COLUMN unit VARCHAR(50) NOT NULL DEFAULT 'Nos'`,
  `ALTER TABLE pr_line_items ADD COLUMN unit VARCHAR(50) NOT NULL DEFAULT 'Nos'`,
  `ALTER TABLE pr_line_items ADD COLUMN gst_percentage DECIMAL(6, 2) NOT NULL DEFAULT 18`,
  `ALTER TABLE pr_line_items ADD COLUMN item_name VARCHAR(255) NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN vendor_acceptance_token VARCHAR(64) NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN vendor_acceptance_mode ENUM('email', 'manual') NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN vendor_acceptance_status ENUM('pending', 'accepted', 'rejected', 'partial') NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN vendor_acceptance_remarks TEXT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN vendor_acceptance_file_name VARCHAR(255) NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN vendor_acceptance_file_path VARCHAR(500) NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN vendor_delivery_confirmed_date DATE NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN vendor_accepted_at TIMESTAMP NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN vendor_acceptance_resume_status VARCHAR(40) NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN discount_amount DECIMAL(15, 2) NOT NULL DEFAULT 0`,
  `ALTER TABLE purchase_requests ADD COLUMN purchase_type ENUM('purchase_order', 'work_order') NOT NULL DEFAULT 'purchase_order'`,
  `ALTER TABLE purchase_orders ADD COLUMN purchase_type ENUM('purchase_order', 'work_order') NOT NULL DEFAULT 'purchase_order'`,
  `ALTER TABLE workflow_tasks ADD COLUMN sla_notified_at TIMESTAMP NULL`,
  // Last calendar day a MORNING SLA-breach reminder was sent (User / L1 / L2 only)
  `ALTER TABLE workflow_tasks ADD COLUMN sla_daily_notified_on DATE NULL`,
  // Last calendar day an EVENING SLA-breach reminder was sent (User / L1 / L2 only)
  `ALTER TABLE workflow_tasks ADD COLUMN sla_evening_notified_on DATE NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN annexure_ii_html LONGTEXT NULL`,
  // Long WO master — Annexure II (site EHS) default rows for Create WO preload
  `ALTER TABLE po_letterhead_masters ADD COLUMN annexure_ii_html LONGTEXT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN cancellation_reason TEXT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN cancellation_attachments_json JSON NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN cancelled_by INT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN cancelled_at TIMESTAMP NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN po_date DATE NULL`,
  // Cloud Run disk is ephemeral — keep SCM Manager signature bytes on the PO
  `ALTER TABLE purchase_orders ADD COLUMN signature_image_data LONGBLOB NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN manual_context_json JSON NULL`,
  `CREATE TABLE IF NOT EXISTS po_site_lookups (
    id INT AUTO_INCREMENT PRIMARY KEY,
    lookup_type ENUM('site_address', 'site_contact', 'project_manager') NOT NULL,
    label TEXT NOT NULL,
    email VARCHAR(150) NULL,
    phone VARCHAR(50) NULL,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_po_site_lookup_type (lookup_type, status)
  )`,
  `ALTER TABLE po_site_lookups MODIFY COLUMN lookup_type ENUM('site_address', 'site_contact', 'project_manager') NOT NULL`,
  `ALTER TABLE document_number_sequences MODIFY COLUMN doc_type ENUM('PR', 'PO', 'WO') NOT NULL`,
  // Own-vendor HOD final: Yes → L2 → CFO; No → L2 → SCM Final (skip CFO)
  `ALTER TABLE rfq_configs ADD COLUMN require_cfo_approval TINYINT(1) NULL`,
  // SCM vendor L1: Yes → L2 → CFO (if CFO exists); No → L2 → SCM RFQ (skip CFO)
  `ALTER TABLE purchase_requests ADD COLUMN require_cfo_approval TINYINT(1) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN billing_location_id INT NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN billing_location VARCHAR(255) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN billing_gst_no VARCHAR(50) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN billing_address TEXT NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN delivery_poc VARCHAR(255) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN place_of_delivery TEXT NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN expected_delivery_timeline VARCHAR(255) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN payment_terms VARCHAR(255) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN work_start_date DATE NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN work_end_date DATE NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN pr_flow ENUM('standard', 'functional') NOT NULL DEFAULT 'standard'`,
  `ALTER TABLE purchase_requests ADD COLUMN approval_user_id INT NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN approval_user_ids JSON NULL`,
  `UPDATE purchase_requests SET pr_flow = 'functional' WHERE approval_user_id IS NOT NULL`,
  `UPDATE purchase_requests SET pr_flow = 'standard' WHERE approval_user_id IS NULL`,
  `UPDATE purchase_requests
     SET approval_user_ids = JSON_ARRAY(approval_user_id)
     WHERE approval_user_id IS NOT NULL
       AND (approval_user_ids IS NULL OR JSON_LENGTH(approval_user_ids) = 0)`,
  `ALTER TABLE purchase_requests MODIFY COLUMN pr_flow ENUM('standard', 'functional') NOT NULL DEFAULT 'standard'`,
  `ALTER TABLE rfq_configs ADD COLUMN recommendation_justification TEXT NULL`,
  `ALTER TABLE rfq_configs ADD COLUMN send_back_remarks TEXT NULL`,
  // WhatsApp notify — optional mobile with country code preferred (e.g. 9198xxxxxxxx)
  `ALTER TABLE users ADD COLUMN phone VARCHAR(20) NULL`,
  `ALTER TABLE users ADD COLUMN designation VARCHAR(150) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN po_creation_by ENUM('scm', 'requester') NOT NULL DEFAULT 'scm'`,
  `ALTER TABLE purchase_orders ADD COLUMN signer_designation VARCHAR(150) NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN po_sign_step VARCHAR(20) NULL`,
  `ALTER TABLE users ADD COLUMN entity_id INT NULL`,
  `CREATE TABLE IF NOT EXISTS email_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email_type VARCHAR(64) NOT NULL,
    status ENUM('queued', 'sent', 'failed', 'skipped') NOT NULL DEFAULT 'queued',
    pr_id INT NULL,
    po_id INT NULL,
    related_id INT NULL,
    pr_number VARCHAR(40) NULL,
    po_number VARCHAR(40) NULL,
    to_addresses TEXT NOT NULL,
    cc_addresses TEXT NULL,
    bcc_addresses TEXT NULL,
    subject VARCHAR(500) NOT NULL,
    message_id VARCHAR(255) NULL,
    error_message TEXT NULL,
    meta_json JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMP NULL,
    INDEX idx_email_logs_created (created_at),
    INDEX idx_email_logs_status (status),
    INDEX idx_email_logs_pr (pr_id),
    INDEX idx_email_logs_type (email_type)
  )`,
  `CREATE TABLE IF NOT EXISTS whatsapp_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    notify_type VARCHAR(64) NOT NULL DEFAULT 'workflow',
    status ENUM('queued', 'sent', 'failed', 'skipped') NOT NULL DEFAULT 'queued',
    pr_id INT NULL,
    po_id INT NULL,
    related_id INT NULL,
    pr_number VARCHAR(40) NULL,
    po_number VARCHAR(40) NULL,
    to_phone VARCHAR(32) NOT NULL,
    template_name VARCHAR(120) NULL,
    stage VARCHAR(120) NULL,
    wamid VARCHAR(255) NULL,
    error_message TEXT NULL,
    parameters_json JSON NULL,
    meta_json JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMP NULL,
    INDEX idx_wa_logs_created (created_at),
    INDEX idx_wa_logs_status (status),
    INDEX idx_wa_logs_pr (pr_id),
    INDEX idx_wa_logs_type (notify_type),
    INDEX idx_wa_logs_phone (to_phone)
  )`,
  `CREATE TABLE IF NOT EXISTS user_activity_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    user_email VARCHAR(255) NULL,
    user_name VARCHAR(200) NULL,
    user_role VARCHAR(80) NULL,
    action VARCHAR(64) NOT NULL,
    resource VARCHAR(255) NULL,
    description VARCHAR(500) NULL,
    ip_address VARCHAR(64) NULL,
    user_agent VARCHAR(500) NULL,
    entity_type VARCHAR(64) NULL,
    entity_id INT NULL,
    entity_label VARCHAR(120) NULL,
    status_code SMALLINT NULL,
    meta_json JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_activity_created (created_at),
    INDEX idx_user_activity_user (user_id),
    INDEX idx_user_activity_action (action),
    INDEX idx_user_activity_email (user_email)
  )`,
  // Post-vendor-acceptance fulfillment: GRN → Invoice → Accounts Manager → Payment
  `ALTER TABLE purchase_orders MODIFY COLUMN status ENUM(
    'draft', 'imported', 'pending_approval', 'pending_buyer_verify', 'approved', 'rejected',
    'sent_to_vendor', 'awaiting_grn', 'grn_completed', 'invoice_entry',
    'pending_accounts_approval', 'approved_for_payment', 'paid', 'cancelled'
  ) DEFAULT 'draft'`,
  `CREATE TABLE IF NOT EXISTS grn_headers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grn_number VARCHAR(40) NOT NULL UNIQUE,
    po_id INT NOT NULL,
    pr_id INT NULL,
    status ENUM('draft', 'submitted', 'fully_received', 'partially_received', 'rejected') NOT NULL DEFAULT 'submitted',
    receipt_date DATE NULL,
    received_by VARCHAR(150) NULL,
    inspected_by VARCHAR(150) NULL,
    location VARCHAR(150) NULL,
    challan_number VARCHAR(100) NULL,
    remarks TEXT NULL,
    received_value DECIMAL(15, 2) NOT NULL DEFAULT 0,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_grn_po (po_id),
    INDEX idx_grn_status (status)
  )`,
  `CREATE TABLE IF NOT EXISTS grn_line_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grn_id INT NOT NULL,
    po_line_item_id INT NULL,
    description TEXT NOT NULL,
    ordered_qty DECIMAL(15, 3) NOT NULL DEFAULT 0,
    received_qty DECIMAL(15, 3) NOT NULL DEFAULT 0,
    unit_price DECIMAL(15, 2) NOT NULL DEFAULT 0,
    line_total DECIMAL(15, 2) NOT NULL DEFAULT 0,
    condition_label VARCHAR(80) NULL,
    FOREIGN KEY (grn_id) REFERENCES grn_headers(id) ON DELETE CASCADE,
    INDEX idx_grn_line_grn (grn_id)
  )`,
  // GRN check result (PO vs GRN approve / reject) and its history
  `ALTER TABLE grn_headers ADD COLUMN review_status ENUM('approved', 'rejected') NULL`,
  `ALTER TABLE grn_headers ADD COLUMN review_history JSON NULL`,
  `CREATE TABLE IF NOT EXISTS grn_line_attachments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grn_line_item_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size INT NOT NULL DEFAULT 0,
    mime_type VARCHAR(120) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (grn_line_item_id) REFERENCES grn_line_items(id) ON DELETE CASCADE,
    INDEX idx_grn_line_att_line (grn_line_item_id)
  )`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_number VARCHAR(80) NULL,
    po_id INT NOT NULL,
    grn_id INT NULL,
    pr_id INT NULL,
    status ENUM(
      'awaiting_upload', 'pending_verification', 'pending_manager_approval',
      'approved_for_payment', 'on_hold', 'discrepancy', 'paid', 'rejected'
    ) NOT NULL DEFAULT 'awaiting_upload',
    vendor_name VARCHAR(255) NULL,
    invoice_date DATE NULL,
    due_date DATE NULL,
    invoice_subtotal DECIMAL(15, 2) NOT NULL DEFAULT 0,
    invoice_tax DECIMAL(15, 2) NOT NULL DEFAULT 0,
    invoice_grand_total DECIMAL(15, 2) NOT NULL DEFAULT 0,
    po_grand_total DECIMAL(15, 2) NOT NULL DEFAULT 0,
    grn_received_value DECIMAL(15, 2) NOT NULL DEFAULT 0,
    invoice_file_name VARCHAR(255) NULL,
    invoice_file_path VARCHAR(500) NULL,
    accounts_remarks TEXT NULL,
    approval_history JSON NULL,
    created_by INT NULL,
    verified_by INT NULL,
    manager_approved_by INT NULL,
    submitted_at TIMESTAMP NULL,
    verified_at TIMESTAMP NULL,
    manager_approved_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_inv_po (po_id),
    INDEX idx_inv_grn (grn_id),
    INDEX idx_inv_status (status)
  )`,
  `ALTER TABLE invoices ADD COLUMN vendor_invoice_token VARCHAR(64) NULL`,
  `ALTER TABLE invoices ADD COLUMN vendor_invoice_mode ENUM('email', 'manual') NULL`,
  `ALTER TABLE invoices ADD COLUMN vendor_notified_at TIMESTAMP NULL`,
  `ALTER TABLE invoices ADD UNIQUE INDEX uk_inv_vendor_token (vendor_invoice_token)`,
  // Persist RFQ quotation binaries in DB — Cloud Run disk is ephemeral
  `ALTER TABLE vendor_quotation_submissions ADD COLUMN quotation_file_data LONGBLOB NULL`,
  `CREATE TABLE IF NOT EXISTS vendor_quotation_files (
    id INT AUTO_INCREMENT PRIMARY KEY,
    submission_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NULL,
    file_data LONGBLOB NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_vqf_submission (submission_id, sort_order)
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id INT NOT NULL,
    po_id INT NOT NULL,
    payment_date DATE NULL,
    payment_mode ENUM('NEFT', 'RTGS', 'IMPS', 'Cheque', 'DD', 'Other') NOT NULL DEFAULT 'NEFT',
    bank_account VARCHAR(150) NULL,
    utr_reference VARCHAR(120) NULL,
    amount_paid DECIMAL(15, 2) NOT NULL DEFAULT 0,
    remarks TEXT NULL,
    receipt_file_name VARCHAR(255) NULL,
    receipt_file_path VARCHAR(500) NULL,
    uploaded_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
    INDEX idx_pay_invoice (invoice_id),
    INDEX idx_pay_po (po_id)
  )`,
  `ALTER TABLE vendors ADD COLUMN contact_name VARCHAR(150) NULL`,
  `ALTER TABLE vendors ADD COLUMN msme ENUM('yes', 'no') NOT NULL DEFAULT 'no'`,
  `ALTER TABLE vendors ADD COLUMN msme_type ENUM('Micro', 'Small', 'Medium') NULL`,
  `ALTER TABLE vendors ADD COLUMN documents_complete ENUM('yes', 'no') NOT NULL DEFAULT 'no'`,
  `ALTER TABLE vendors MODIFY COLUMN msme VARCHAR(150) NULL`,
  `CREATE TABLE IF NOT EXISTS pr_attachments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pr_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size INT NOT NULL DEFAULT 0,
    mime_type VARCHAR(120) NULL,
    file_data LONGBLOB NULL,
    uploaded_by INT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pr_id) REFERENCES purchase_requests(id) ON DELETE CASCADE,
    INDEX idx_pr_attachments_pr (pr_id)
  )`,
  `ALTER TABLE purchase_requests ADD COLUMN request_category ENUM('Product', 'Service') NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN project_detail VARCHAR(255) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN special_notes TEXT NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN scope_of_work LONGTEXT NULL`,
  `ALTER TABLE purchase_requests MODIFY COLUMN payment_terms TEXT NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN delivery_poc_email VARCHAR(255) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN delivery_poc_phone VARCHAR(50) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN project_manager_ho VARCHAR(255) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN project_manager_contact VARCHAR(50) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN project_manager_email VARCHAR(255) NULL`,
  `ALTER TABLE po_letterhead_masters MODIFY COLUMN po_type ENUM('short_po', 'long_po', 'short_wo', 'long_wo', 'custom_short_po', 'custom_long_po', 'custom_short_wo', 'custom_long_wo') NOT NULL`,
  `ALTER TABLE purchase_orders MODIFY COLUMN po_type ENUM('short_po', 'long_po', 'short_wo', 'long_wo', 'custom_short_po', 'custom_long_po', 'custom_short_wo', 'custom_long_wo') NOT NULL DEFAULT 'short_po'`,
  // Allow decimal quantities on PO line items (e.g. 2.5)
  `ALTER TABLE po_line_items MODIFY COLUMN quantity DECIMAL(15, 3) NOT NULL DEFAULT 1`,
  `ALTER TABLE pr_line_items MODIFY COLUMN quantity DECIMAL(15, 3) NOT NULL DEFAULT 1`,
  // Entity location addresses for Create PR / PO autofill
  `ALTER TABLE entity_locations ADD COLUMN billing_address TEXT NULL`,
  `ALTER TABLE entity_locations ADD COLUMN site_address TEXT NULL`,
  // SASS purchase type — L1 (user) → L2 Srivaths → Mugesh → invoice → Accounts (no SCM)
  `ALTER TABLE purchase_requests MODIFY COLUMN purchase_type ENUM('purchase_order', 'work_order', 'sass', 'online_purchase') NOT NULL DEFAULT 'purchase_order'`,
  `ALTER TABLE purchase_orders MODIFY COLUMN purchase_type ENUM('purchase_order', 'work_order', 'sass', 'online_purchase') NOT NULL DEFAULT 'purchase_order'`,
  `ALTER TABLE document_number_sequences MODIFY COLUMN doc_type ENUM('PR', 'PO', 'WO', 'OP') NOT NULL`,
  // New Joiners Laptop Purchase — HR roster → Mugesh → Reginold RFQ → L1/L2 → SCM
  `ALTER TABLE purchase_requests MODIFY COLUMN purchase_type ENUM('purchase_order', 'work_order', 'sass', 'online_purchase', 'new_joiners_laptop') NOT NULL DEFAULT 'purchase_order'`,
  `ALTER TABLE purchase_orders MODIFY COLUMN purchase_type ENUM('purchase_order', 'work_order', 'sass', 'online_purchase', 'new_joiners_laptop') NOT NULL DEFAULT 'purchase_order'`,
  `ALTER TABLE purchase_requests ADD COLUMN joiner_details_json JSON NULL`,
  `ALTER TABLE document_number_sequences MODIFY COLUMN doc_type ENUM('PR', 'PO', 'WO', 'OP', 'NJL') NOT NULL`,
  // SASS: vendor is known on Create PR — no RFQ entry
  `ALTER TABLE purchase_requests ADD COLUMN vendor_id INT NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN vendor_name VARCHAR(150) NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN vendor_email VARCHAR(150) NULL`,
  // Cloud Subscription recurring lifecycle
  `ALTER TABLE purchase_requests ADD COLUMN sass_subscription_mode ENUM('one_time', 'recurring') NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN sass_billing_frequency ENUM('monthly', 'quarterly', 'yearly') NULL`,
  `ALTER TABLE purchase_requests ADD COLUMN sass_subscription_start_date DATE NULL`,
  `ALTER TABLE workflow_tasks ADD COLUMN subscription_renewal_id INT NULL`,
  `CREATE TABLE IF NOT EXISTS cloud_subscriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    subscription_number VARCHAR(40) NOT NULL,
    purchase_request_id INT NOT NULL,
    requester_id INT NOT NULL,
    vendor_id INT NULL,
    vendor_name VARCHAR(255) NULL,
    cloud_provider VARCHAR(255) NULL,
    subscription_plan VARCHAR(255) NULL,
    subscription_type ENUM('one_time', 'recurring') NOT NULL DEFAULT 'recurring',
    billing_frequency ENUM('monthly', 'quarterly', 'yearly') NULL,
    start_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    status ENUM('ACTIVE','EXPIRING_SOON','EXPIRED','RENEWAL_PENDING','RENEWED','CANCELLED','PENDING_ACTIVATION') NOT NULL DEFAULT 'PENDING_ACTIVATION',
    renewal_status ENUM('NOT_REQUIRED','AVAILABLE','PENDING','APPROVED','RENEWED','CANCELLED') NOT NULL DEFAULT 'NOT_REQUIRED',
    renewal_number INT NOT NULL DEFAULT 0,
    title VARCHAR(500) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_cloud_sub_number (subscription_number),
    UNIQUE KEY uq_cloud_sub_pr (purchase_request_id),
    INDEX idx_cloud_sub_status_expiry (status, expiry_date),
    INDEX idx_cloud_sub_requester (requester_id),
    FOREIGN KEY (purchase_request_id) REFERENCES purchase_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (requester_id) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS subscription_notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    subscription_id INT NOT NULL,
    renewal_number INT NOT NULL DEFAULT 0,
    notification_type ENUM('EXPIRY_7_DAYS','EXPIRY_3_DAYS','EXPIRY_1_DAY','POST_EXPIRY_DAY_1','POST_EXPIRY_DAY_2') NOT NULL,
    period_expiry_date DATE NOT NULL,
    dedupe_key VARCHAR(120) NOT NULL,
    scheduled_date DATE NULL,
    sent_at TIMESTAMP NULL,
    status ENUM('pending','sent','skipped','failed') NOT NULL DEFAULT 'pending',
    error_message VARCHAR(500) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_sub_notif_dedupe (dedupe_key),
    INDEX idx_sub_notif_sub (subscription_id, renewal_number),
    FOREIGN KEY (subscription_id) REFERENCES cloud_subscriptions(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS subscription_renewals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    renewal_number_label VARCHAR(40) NULL,
    subscription_id INT NOT NULL,
    original_purchase_request_id INT NOT NULL,
    renewal_number INT NOT NULL,
    requester_id INT NOT NULL,
    previous_start_date DATE NOT NULL,
    previous_expiry_date DATE NOT NULL,
    new_start_date DATE NOT NULL,
    new_expiry_date DATE NOT NULL,
    billing_frequency ENUM('monthly', 'quarterly', 'yearly') NOT NULL,
    status ENUM('RENEWAL_PENDING','L1_APPROVAL_PENDING','APPROVAL_IN_PROGRESS','APPROVED','REJECTED','RENEWAL_COMPLETED','RENEWAL_CANCELLED') NOT NULL DEFAULT 'L1_APPROVAL_PENDING',
    current_stage VARCHAR(60) NULL,
    approval_user_id INT NULL,
    submitted_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_sub_renewal_period (subscription_id, renewal_number),
    INDEX idx_sub_renewal_status (status),
    FOREIGN KEY (subscription_id) REFERENCES cloud_subscriptions(id) ON DELETE CASCADE,
    FOREIGN KEY (original_purchase_request_id) REFERENCES purchase_requests(id),
    FOREIGN KEY (requester_id) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS po_documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    po_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size INT NOT NULL DEFAULT 0,
    mime_type VARCHAR(120) NULL,
    notes VARCHAR(255) NULL,
    file_data LONGBLOB NULL,
    uploaded_by INT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_po_documents_po (po_id),
    FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
  )`,
  `ALTER TABLE purchase_requests MODIFY COLUMN vendor_selection ENUM('own', 'scm', 'it') NOT NULL DEFAULT 'scm'`,

  // ---- GRN to payment: rejected goods, returns, advances, TDS, retention, credit notes, payment runs
  `ALTER TABLE grn_headers MODIFY COLUMN status ENUM('draft', 'submitted', 'fully_received', 'partially_received', 'rejected', 'cancelled') NULL DEFAULT 'draft'`,
  `ALTER TABLE grn_headers ADD COLUMN vehicle_number VARCHAR(40) NULL`,
  `ALTER TABLE grn_headers ADD COLUMN eway_bill_number VARCHAR(40) NULL`,
  `ALTER TABLE grn_line_items ADD COLUMN rejected_qty DECIMAL(15,3) NOT NULL DEFAULT 0`,
  `ALTER TABLE grn_line_items ADD COLUMN batch_number VARCHAR(100) NULL`,
  `ALTER TABLE grn_line_items ADD COLUMN expiry_date DATE NULL`,
  `ALTER TABLE grn_line_items ADD COLUMN remarks VARCHAR(500) NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN short_closed_at TIMESTAMP NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN short_closed_by INT NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN short_close_reason VARCHAR(500) NULL`,
  `ALTER TABLE invoices ADD COLUMN gst_type ENUM('intra', 'inter') NULL`,
  `ALTER TABLE payments ADD COLUMN purpose ENUM('invoice', 'retention') NOT NULL DEFAULT 'invoice'`,
  `ALTER TABLE payments ADD COLUMN batch_id INT NULL`,
  `ALTER TABLE payments ADD COLUMN reversed_at TIMESTAMP NULL`,
  `ALTER TABLE payments ADD COLUMN reversed_by INT NULL`,
  `ALTER TABLE payments ADD COLUMN reversal_reason VARCHAR(500) NULL`,
  `ALTER TABLE payments ADD COLUMN advice_sent_at TIMESTAMP NULL`,
  `CREATE TABLE IF NOT EXISTS grn_returns (
    id INT AUTO_INCREMENT PRIMARY KEY,
    return_number VARCHAR(40) NOT NULL UNIQUE,
    grn_id INT NOT NULL,
    po_id INT NOT NULL,
    return_date DATE NOT NULL,
    reason VARCHAR(500) NOT NULL,
    replacement TINYINT(1) NOT NULL DEFAULT 1,
    amount DECIMAL(15,2) NOT NULL DEFAULT 0,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_grn_returns_po (po_id),
    FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS grn_return_lines (
    id INT AUTO_INCREMENT PRIMARY KEY,
    return_id INT NOT NULL,
    grn_line_item_id INT NOT NULL,
    quantity DECIMAL(15,3) NOT NULL,
    FOREIGN KEY (return_id) REFERENCES grn_returns(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS vendor_notes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    note_number VARCHAR(40) NOT NULL UNIQUE,
    note_type ENUM('debit', 'credit') NOT NULL,
    po_id INT NOT NULL,
    invoice_id INT NULL,
    return_id INT NULL,
    vendor_name VARCHAR(255) NOT NULL,
    note_date DATE NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    vendor_reference VARCHAR(100) NULL,
    status ENUM('open', 'refunded', 'cancelled') NOT NULL DEFAULT 'open',
    refund_date DATE NULL,
    refund_reference VARCHAR(120) NULL,
    refund_amount DECIMAL(15,2) NULL,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_vendor_notes_vendor (vendor_name),
    FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS vendor_advances (
    id INT AUTO_INCREMENT PRIMARY KEY,
    advance_number VARCHAR(40) NOT NULL UNIQUE,
    po_id INT NOT NULL,
    vendor_name VARCHAR(255) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    status ENUM('requested', 'approved', 'rejected', 'paid', 'cancelled') NOT NULL DEFAULT 'requested',
    requested_by INT NULL,
    decided_by INT NULL,
    decided_at TIMESTAMP NULL,
    decision_remarks VARCHAR(500) NULL,
    payment_date DATE NULL,
    payment_mode VARCHAR(20) NULL,
    bank_account VARCHAR(150) NULL,
    utr_reference VARCHAR(120) NULL,
    receipt_file_name VARCHAR(255) NULL,
    receipt_file_path VARCHAR(500) NULL,
    paid_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS invoice_settlements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id INT NOT NULL,
    payment_id INT NULL,
    kind ENUM('tds', 'retention', 'discount', 'advance', 'note') NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    ref_id INT NULL,
    section VARCHAR(80) NULL,
    rate DECIMAL(6,3) NULL,
    base_amount DECIMAL(15,2) NULL,
    remarks VARCHAR(500) NULL,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reversed_at TIMESTAMP NULL,
    INDEX idx_settlements_ref (kind, ref_id),
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS payment_batches (
    id INT AUTO_INCREMENT PRIMARY KEY,
    batch_number VARCHAR(40) NOT NULL UNIQUE,
    pay_date DATE NOT NULL,
    bank_account VARCHAR(150) NOT NULL,
    payment_mode VARCHAR(20) NOT NULL DEFAULT 'NEFT',
    status ENUM('pending_approval', 'approved', 'rejected', 'paid', 'cancelled') NOT NULL DEFAULT 'pending_approval',
    remarks VARCHAR(500) NULL,
    created_by INT NULL,
    decided_by INT NULL,
    decided_at TIMESTAMP NULL,
    decision_remarks VARCHAR(500) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS payment_batch_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    batch_id INT NOT NULL,
    invoice_id INT NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    status ENUM('open', 'paid', 'removed') NOT NULL DEFAULT 'open',
    payment_id INT NULL,
    FOREIGN KEY (batch_id) REFERENCES payment_batches(id) ON DELETE CASCADE,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS ap_settings (
    id TINYINT PRIMARY KEY,
    tolerance_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
    tolerance_amount DECIMAL(15,2) NOT NULL DEFAULT 1,
    auto_match TINYINT(1) NOT NULL DEFAULT 0,
    separate_approval TINYINT(1) NOT NULL DEFAULT 0,
    msme_days INT NOT NULL DEFAULT 45,
    updated_by INT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `INSERT IGNORE INTO ap_settings (id) VALUES (1)`,
  // ---- Payment plan of a PO: advance and balance in any %, or monthly
  `CREATE TABLE IF NOT EXISTS po_payment_stages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    po_id INT NOT NULL,
    position INT NOT NULL,
    label VARCHAR(120) NOT NULL,
    percent DECIMAL(9,4) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    due_on ENUM('advance', 'after_grn', 'date', 'delivery', 'progress', 'retention', 'milestone', 'running') NOT NULL,
    due_date DATE NULL,
    /** Delivery number, quantity percent, or months of retention. */
    trigger_value DECIMAL(9,2) NULL,
    /** Milestone marked done, or the day a work order was completed. */
    done_at DATETIME NULL,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_po_payment_stages_po (po_id),
    FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
  )`,
  `ALTER TABLE invoices ADD COLUMN stage_id INT NULL`,
  `ALTER TABLE po_payment_stages MODIFY due_on ENUM('advance', 'after_grn', 'date', 'delivery', 'progress', 'retention', 'milestone', 'running') NOT NULL`,
  `ALTER TABLE po_payment_stages ADD COLUMN trigger_value DECIMAL(9,2) NULL`,
  `ALTER TABLE po_payment_stages ADD COLUMN done_at DATETIME NULL`,
  `ALTER TABLE purchase_orders ADD COLUMN payment_mode VARCHAR(12) NOT NULL DEFAULT 'fixed'`,
  `ALTER TABLE purchase_orders ADD COLUMN certified_percent DECIMAL(6,2) NULL`,
];

/** Idempotent index creation for PR/PO list & track performance */
const PERFORMANCE_INDEXES = [
  // purchase_requests
  { table: 'purchase_requests', name: 'idx_pr_department', columns: 'department_id' },
  { table: 'purchase_requests', name: 'idx_pr_entity', columns: 'entity_id' },
  { table: 'purchase_requests', name: 'idx_pr_status_submitted', columns: 'status, submitted_at, id' },
  { table: 'purchase_requests', name: 'idx_pr_status_created', columns: 'status, created_at, id' },
  // purchase_orders
  { table: 'purchase_orders', name: 'idx_po_pr_status', columns: 'pr_id, status' },
  { table: 'purchase_orders', name: 'idx_po_created_by_created', columns: 'created_by, created_at' },
  { table: 'purchase_orders', name: 'idx_po_created_by_status', columns: 'created_by, status' },
  { table: 'purchase_orders', name: 'idx_po_status_created', columns: 'status, created_at' },
  { table: 'purchase_orders', name: 'idx_po_entity', columns: 'entity_id' },
  { table: 'purchase_orders', name: 'idx_po_vendor_name', columns: 'vendor_name' },
  // line items / approvals / tasks
  { table: 'pr_line_items', name: 'idx_pr_line_pr', columns: 'pr_id' },
  { table: 'po_line_items', name: 'idx_po_line_po', columns: 'po_id' },
  { table: 'pr_approvals', name: 'idx_pr_approvals_pr', columns: 'pr_id' },
  { table: 'pr_approvals', name: 'idx_pr_approvals_pr_created', columns: 'pr_id, created_at' },
  { table: 'workflow_tasks', name: 'idx_task_pr', columns: 'pr_id' },
  { table: 'workflow_tasks', name: 'idx_task_user_status', columns: 'assigned_user_id, status' },
  // RFQ lookups used by ready-for-PO EXISTS
  { table: 'rfq_configs', name: 'idx_rfq_config_finalized', columns: 'finalized_at' },
  { table: 'rfq_configs', name: 'idx_rfq_config_recommended', columns: 'recommended_invitation_id' },
];

const FULLTEXT_INDEXES = [
  {
    table: 'purchase_requests',
    name: 'ft_pr_search',
    columns: 'pr_number, title',
  },
  {
    table: 'purchase_orders',
    name: 'ft_po_search',
    columns: 'po_number, vendor_name',
  },
];

async function indexExists(table, name) {
  const [rows] = await pool.query(
    `SELECT 1 AS ok
     FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = ?
       AND index_name = ?
     LIMIT 1`,
    [table, name]
  );
  return rows.length > 0;
}

async function ensurePerformanceIndexes() {
  for (const idx of PERFORMANCE_INDEXES) {
    try {
      if (await indexExists(idx.table, idx.name)) continue;
      await pool.query(`CREATE INDEX \`${idx.name}\` ON \`${idx.table}\` (${idx.columns})`);
      console.log(`Index created: ${idx.table}.${idx.name}`);
    } catch (err) {
      const msg = String(err.message || '');
      if (msg.includes('Duplicate') || msg.includes('already exists')) continue;
      console.warn(`Index skipped ${idx.table}.${idx.name}:`, msg);
    }
  }

  for (const idx of FULLTEXT_INDEXES) {
    try {
      if (await indexExists(idx.table, idx.name)) continue;
      await pool.query(
        `CREATE FULLTEXT INDEX \`${idx.name}\` ON \`${idx.table}\` (${idx.columns})`
      );
      console.log(`Fulltext index created: ${idx.table}.${idx.name}`);
    } catch (err) {
      const msg = String(err.message || '');
      if (msg.includes('Duplicate') || msg.includes('already exists')) continue;
      console.warn(`Fulltext index skipped ${idx.table}.${idx.name}:`, msg);
    }
  }
}

export async function runStartupMigrations() {
  for (const sql of MIGRATIONS) {
    try {
      await pool.query(sql);
    } catch (err) {
      if (String(err.message || '').includes('Duplicate column')) continue;
      console.warn('Migration skipped:', err.message);
    }
  }

  // Personal GCP (viyan-p2p): never keep Refex production emails in this database.
  try {
    const projectId = String(
      process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || ''
    ).trim();
    if (projectId === 'viyan-p2p') {
      const [del] = await pool.query(
        `DELETE FROM users
         WHERE LOWER(email) LIKE '%@refex.%'
            OR LOWER(email) LIKE '%refex.co.in%'
            OR LOWER(email) LIKE '%refexfleet.com%'
            OR LOWER(email) LIKE '%refexgroup.com%'
            OR LOWER(email) LIKE '%refexls.com%'
            OR LOWER(email) LIKE '%refexone.com%'`
      );
      if (del?.affectedRows) {
        console.log(`viyan-p2p: removed ${del.affectedRows} Refex email user(s)`);
      }
    }
  } catch (err) {
    console.warn('viyan-p2p Refex user cleanup skipped:', err.message);
  }

  try {
    await ensurePerformanceIndexes();
  } catch (err) {
    console.warn('Performance index migration skipped:', err.message);
  }

  try {
    const { seedNavigationPermissions } = await import('./permissionService.js');
    await seedNavigationPermissions();
  } catch (err) {
    console.warn('Navigation permission seed skipped:', err.message);
  }

  try {
    await ensureHrDemoUser();
  } catch (err) {
    console.warn('HR demo user seed skipped:', err.message);
  }

  try {
    const { seedLetterheadDefaults } = await import('./poLetterheadService.js');
    await seedLetterheadDefaults();
  } catch (err) {
    console.warn('Letterhead seed skipped:', err.message);
  }

  try {
    const { seedDefaultCategories, seedDefaultSiteContacts, seedDefaultProjectManagers } =
      await import('./masterService.js');
    await seedDefaultCategories();
    const siteContacts = await seedDefaultSiteContacts();
    const projectManagers = await seedDefaultProjectManagers();
    console.log(`Site contact lookup seed: ${siteContacts} contacts`);
    console.log(`Project manager lookup seed: ${projectManagers} managers`);
  } catch (err) {
    console.warn('Category / site-contact / project-manager seed skipped:', err.message);
  }

  try {
    const { ensurePreferredScmBuyerRole, reassignPendingScmBuyerTasks, getPreferredScmBuyerEmails } =
      await import('../utils/scmAssignee.js');
    const roleUpdated = await ensurePreferredScmBuyerRole();
    const reassigned = await reassignPendingScmBuyerTasks();
    console.log(
      `SCM Buyer assignees: ${getPreferredScmBuyerEmails().join(', ')}` +
        ` (role updates=${roleUpdated}, pending tasks role-queued=${reassigned.updated})`
    );
  } catch (err) {
    console.warn('SCM Buyer assignee seed skipped:', err.message);
  }

  try {
    const {
      ensurePreferredScmManagerUser,
      reassignPendingScmManagerTasks,
      getPreferredScmManagerEmail,
    } = await import('../utils/scmAssignee.js');
    const managerId = await ensurePreferredScmManagerUser();
    const { ensureScmManagerApprover, RGML_SCM_MANAGER_EMAIL, RGML_SCM_MANAGER_NAME } = await import(
      '../utils/scmAssignee.js'
    );
    const meetId = await ensureScmManagerApprover(RGML_SCM_MANAGER_EMAIL, RGML_SCM_MANAGER_NAME);
    if (meetId) {
      const { seedUserPermissionsForRole, ROLE_DEFAULT_PERMISSIONS } = await import('./permissionService.js');
      await pool.query(
        `UPDATE users SET role = 'SCM Manager', is_active = 1, designation = 'COO-RGML' WHERE id = ?`,
        [meetId]
      );
      await pool.query(`DELETE FROM user_permissions WHERE user_id = ?`, [meetId]);
      const meetPerms = ROLE_DEFAULT_PERMISSIONS['SCM Manager'] || [];
      for (const code of meetPerms) {
        await pool.query(
          `INSERT IGNORE INTO user_permissions (user_id, permission_code) VALUES (?, ?)`,
          [meetId, code]
        );
      }
      await seedUserPermissionsForRole(meetId, 'SCM Manager');
      await pool.query(
        `UPDATE purchase_orders po
         LEFT JOIN entity_masters em ON em.id = po.entity_id
         SET po.approval_manager_id = ?
         WHERE po.status = 'pending_approval'
           AND po.approval_manager_id IS NULL
           AND (
             UPPER(IFNULL(em.code, '')) = 'RGML'
             OR LOWER(IFNULL(em.name, '')) LIKE '%green mobility%'
             OR LOWER(IFNULL(po.entity, '')) LIKE '%rgml%'
             OR LOWER(IFNULL(po.entity, '')) LIKE '%green mobility%'
           )`,
        [meetId]
      );
      await pool.query(
        `UPDATE workflow_tasks wt
         JOIN purchase_orders po ON po.pr_id = wt.pr_id
         SET wt.assigned_user_id = po.approval_manager_id
         WHERE wt.task_type = 'PO_APPROVAL'
           AND wt.assigned_role = 'SCM Manager'
           AND wt.status = 'pending'
           AND po.approval_manager_id IS NOT NULL`
      );
    }
    const reassignedMgr = await reassignPendingScmManagerTasks();
    if (managerId) {
      const { seedUserPermissionsForRole } = await import('./permissionService.js');
      await seedUserPermissionsForRole(managerId, 'SCM Manager');
      await pool.query(
        `INSERT IGNORE INTO user_permissions (user_id, permission_code) VALUES (?, ?)`,
        [managerId, 'nav.scm_manager_dashboard']
      );
    }
    console.log(
      `SCM Manager assignee: ${getPreferredScmManagerEmail()} id=${managerId}` +
        ` (pending tasks assigned=${reassignedMgr.updated})`
    );
  } catch (err) {
    console.warn('SCM Manager assignee seed skipped:', err.message);
  }

  try {
    const { reassignVendorAcceptanceTasksToRequesters } = await import('./poService.js');
    const va = await reassignVendorAcceptanceTasksToRequesters();
    console.log(`Vendor acceptance tasks assigned to requesters: ${va.updated}`);
  } catch (err) {
    console.warn('Vendor acceptance task migration skipped:', err.message);
  }

  try {
    const { ensureDefaultScmManagerSignature } = await import('./signatureService.js');
    const sig = await ensureDefaultScmManagerSignature({ backfill: true });
    if (sig?.ok) {
      console.log(
        `SCM Manager default signature seeded for ${sig.managerEmail}` +
          ` (galleryId=${sig.galleryId}, backfilledPOs=${sig.backfilled})`
      );
    } else {
      console.warn('SCM Manager default signature seed skipped:', sig?.reason || 'unknown');
    }
  } catch (err) {
    console.warn('SCM Manager default signature seed skipped:', err.message);
  }

  try {
    const {
      healMisroutedNewJoinersLaptopPrs,
      healNewJoinersLaptopLineItems,
    } = await import('./newJoinersLaptopWorkflow.js');
    const njlHeal = await healMisroutedNewJoinersLaptopPrs();
    if (njlHeal.healed) {
      console.log(
        `New Joiners Laptop heal: scanned=${njlHeal.scanned}, healed=${njlHeal.healed} → Mugesh approval`
      );
    }
    const lineHeal = await healNewJoinersLaptopLineItems();
    if (lineHeal.healed) {
      console.log(
        `New Joiners Laptop lines: scanned=${lineHeal.scanned}, healed=${lineHeal.healed} → Laptop × qty`
      );
    }
  } catch (err) {
    console.warn('New Joiners Laptop heal skipped:', err.message);
  }

  try {
    const {
      rewriteConsumedCloudSubscriptionPoNumbers,
      rerouteMugeshRequesterSassToInvoiceUpload,
      clearStaleSassPrApprovalTasks,
      skipRedundantSassL2WhenL1WasSrivaths,
      moveCloudSubscriptionOffCfoQueue,
    } = await import('./sassWorkflow.js');
    const result = await rewriteConsumedCloudSubscriptionPoNumbers();
    console.log(
      `Cloud Subscription PO rewrite: scanned=${result.scanned}, rewritten=${result.rewritten}, sequencesFixed=${result.sequencesFixed}`
    );
    const mugeshFix = await rerouteMugeshRequesterSassToInvoiceUpload();
    if (mugeshFix.scanned) {
      console.log(
        `Cloud Subscription Mugesh-requester reroute: scanned=${mugeshFix.scanned}, rerouted=${mugeshFix.rerouted}, tasksEnsured=${mugeshFix.tasksEnsured}`
      );
    }
    const staleFix = await clearStaleSassPrApprovalTasks();
    if (staleFix.cleared) {
      console.log(`Cloud Subscription stale PR approval tasks cleared: ${staleFix.cleared}`);
    }
    const l2Skip = await skipRedundantSassL2WhenL1WasSrivaths();
    const offCfo = await moveCloudSubscriptionOffCfoQueue();
    if (offCfo.moved) {
      console.log(
        `Cloud Subscription moved off CFO approval: scanned=${offCfo.scanned}, moved=${offCfo.moved}`
      );
    }
    if (l2Skip.skipped) {
      console.log(
        `Cloud Subscription L2 skip (L1 was Srivaths): scanned=${l2Skip.scanned}, skipped=${l2Skip.skipped}`
      );
    }
  } catch (err) {
    console.warn('Cloud Subscription PO number rewrite skipped:', err.message);
  }

  try {
    const { repairUnsignedManualPosToPendingApproval } = await import('./poService.js');
    const manualFix = await repairUnsignedManualPosToPendingApproval();
    if (manualFix.scanned) {
      console.log(
        `Manual PO draft repair: scanned=${manualFix.scanned}, repaired=${manualFix.repaired}`
      );
    }
  } catch (err) {
    console.warn('Manual PO approval repair skipped:', err.message);
  }

  try {
    const { rewriteDraftPoNumbersToPlaceholders } = await import('./poService.js');
    const draftFix = await rewriteDraftPoNumbersToPlaceholders();
    if (draftFix.rewritten || draftFix.sequencesFixed) {
      console.log(
        `Draft PO number rewrite: scanned=${draftFix.scanned}, rewritten=${draftFix.rewritten}, sequencesFixed=${draftFix.sequencesFixed}`
      );
    }
  } catch (err) {
    console.warn('Draft PO number rewrite skipped:', err.message);
  }
}

/** Local demo HR login for New Joiners Laptop Purchase. */
async function ensureHrDemoUser() {
  const email = 'hr@procure.com';
  const [existing] = await pool.query(`SELECT id, role FROM users WHERE email = ? LIMIT 1`, [email]);
  let userId = existing[0]?.id || null;
  if (!userId) {
    const bcrypt = (await import('bcryptjs')).default;
    const hash = await bcrypt.hash('demo1234', 10);
    const [deptRows] = await pool.query(
      `SELECT id FROM departments WHERE name = 'HR & Admin' LIMIT 1`
    );
    const departmentId = deptRows[0]?.id || null;
    const [result] = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, department_id, is_active)
       VALUES (?, ?, ?, 'HR', ?, 1)`,
      ['Sathyakala HR', email, hash, departmentId]
    );
    userId = result.insertId;
    console.log(`HR demo user created: ${email} / demo1234`);
  } else if (String(existing[0].role) !== 'HR') {
    await pool.query(`UPDATE users SET role = 'HR', is_active = 1 WHERE id = ?`, [userId]);
    console.log(`HR demo user role updated: ${email}`);
  }

  if (userId) {
    const { seedUserPermissionsForRole } = await import('./permissionService.js');
    await seedUserPermissionsForRole(userId, 'HR');
  }
}
