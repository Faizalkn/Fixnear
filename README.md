# Fixnear
A location-based platform designed to help users find and connect with nearby services easily.

## Issue routing

The employee registration and profile forms use the approved authority list returned by `GET /api/metadata/issue-routing`. New issue reports include their recommended routing departments; unassigned reports are shown to and claimable by employees in those departments. Categories with multiple recommended authorities can be handled by either authority. Older category names remain supported and are normalized when new reports are submitted.

Damaged public-building reports route to LSGI until the owning department can be identified. Reports categorized as “Other” route to District Administration for triage.

## Google login

Set `GOOGLE_CLIENT_ID` in `backend/.env` and `VITE_GOOGLE_CLIENT_ID` in `frontend/vite-project/.env` to the same Google OAuth Web client ID. Add the local frontend origin and deployed frontend origin to that OAuth client's authorized JavaScript origins. Before starting the updated backend against an existing database, run `node scripts/migrateGoogleAuth.js` from the `backend` directory to make the unique phone index sparse for new users who have not completed their profiles yet.

## WhatsApp complaint notifications

Users can opt in to WhatsApp notifications during registration or from their profile. Notifications are sent only to opted-in users when a complaint is created. Configure `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and `WHATSAPP_API_VERSION` in `backend/.env`; optional settings are `WHATSAPP_COUNTRY_CODE` (defaults to `91`), `WHATSAPP_COMPLAINT_TEMPLATE_NAME` (defaults to `fixnear_complaint_registered`), and `WHATSAPP_TEMPLATE_LANGUAGE` (defaults to `en`).

Create and get Meta approval for a WhatsApp message template with six body parameters in this order: recipient name, complaint ID, issue type, location, date, and status. Meta template messages are required for these business-initiated notifications. Never expose the access token in frontend code.

## Admin panel

Admin routes are protected by access-token validation and the `ADMIN` or `SUPER_ADMIN` role. The panel includes live complaint counts and monthly/department/district analytics, complaint search and review, status/priority/assignment actions, citizen and employee account management, employee performance, complaint mapping, notification history, announcements, admin activity, and filtered complaint CSV exports. Complaint status/assignment history is stored with each complaint. Overdue complaints are escalated by a backend worker every 15 minutes; configure `OVERDUE_COMPLAINT_DAYS` to change the default seven-day threshold.

Departments and category routing currently come from the approved static catalog in `backend/config/issueRouting.js`; the admin panel can view and assign those departments but does not yet support creating or editing the catalog. Donation and Razorpay records do not exist in this project, and the existing advertisement submission UI is explicitly disabled, so those management screens are not represented as working features. Reports currently export CSV; PDF and Excel exports are not configured.
