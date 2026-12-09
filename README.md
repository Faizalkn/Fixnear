# Fixnear
A location-based platform designed to help users find and connect with nearby services easily.

## Issue routing

The employee registration and profile forms use the approved authority list returned by `GET /api/metadata/issue-routing`. New issue reports include their recommended routing departments; unassigned reports are shown to and claimable by employees in those departments. Categories with multiple recommended authorities can be handled by either authority. Older category names remain supported and are normalized when new reports are submitted.

Damaged public-building reports route to LSGI until the owning department can be identified. Reports categorized as “Other” route to District Administration for triage.
