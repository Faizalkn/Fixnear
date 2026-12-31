import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import "../EmployeeRegistration.css";
import { API_BASE_URL } from "../config";
import { useIssueRoutingMetadata } from "../hooks/useIssueRoutingMetadata";

const fields = [
	{ name: "name", label: "Full name", type: "text", placeholder: "Enter employee name" },
	{ name: "email", label: "Email address", type: "email", placeholder: "name@company.com" },
	{ name: "phone", label: "Phone number", type: "tel", placeholder: "Enter phone number" },
	{ name: "employeeId", label: "Employee ID", type: "text", placeholder: "Enter employee ID" },
	{ name: "department", label: "Department", type: "select", placeholder: "Select department" },
	{ name: "designation", label: "Designation", type: "text", placeholder: "Enter designation" },
	{ name: "office", label: "Office", type: "text", placeholder: "Enter office location" },
	{ name: "serviceArea", label: "Service area", type: "text", placeholder: "Enter service area" },
	{ name: "password", label: "Password", type: "password", placeholder: "Create a password" },
];

export default function EmployeRegistraion() {
	const { departments, loading: routingLoading, error: routingError } =
		useIssueRoutingMetadata();
	const [formData, setFormData] = useState(
		Object.fromEntries(fields.map(({ name }) => [name, ""])),
	);
	const inFlight = useRef(false);
	const [loading, setLoading] = useState(false);
	const [submitted, setSubmitted] = useState(false);
	const [submitError, setSubmitError] = useState("");
	const [profilePic, setProfilePic] = useState(null);
	const [profilePreview, setProfilePreview] = useState("");
	const [idProof, setIdProof] = useState(null);

	useEffect(() => {
		return () => {
			if (profilePreview) URL.revokeObjectURL(profilePreview);
		};
	}, [profilePreview]);

	function handleChange(event) {
		const { name, value, files } = event.target;
		if (files) {
			const file = files[0];
			if (!file) return;

			const allowedTypes =
				name === "profilepic"
					? ["image/jpeg", "image/png", "image/webp"]
					: ["image/jpeg", "image/png", "application/pdf"];
			if (!allowedTypes.includes(file.type)) {
				setSubmitError(
					name === "profilepic"
						? "Profile picture must be JPG, PNG or WEBP."
						: "ID proof must be PDF, JPG or PNG.",
				);
				event.target.value = "";
				return;
			}

			if (file.size > 5 * 1024 * 1024) {
				setSubmitError("The selected file must not exceed 5 MB.");
				event.target.value = "";
				return;
			}

			setSubmitError("");
			if (name === "profilepic") {
				setProfilePic(file);
				setProfilePreview(URL.createObjectURL(file));
			} else {
				setIdProof(file);
			}
		} else {
			setFormData((current) => ({ ...current, [name]: value }));
		}
	}

	async function handleSubmit(event) {
		event.preventDefault();
		if (inFlight.current) return;
		inFlight.current = true;
		setLoading(true);
		setSubmitted(false);
		setSubmitError("");
		try {
			if (!profilePic) {
				setSubmitError("Please upload your profile picture.");
				return;
			}
			if (!idProof) {
				setSubmitError("Please upload your identity proof.");
				return;
			}
			const uploadData = new FormData();
			Object.entries(formData).forEach(([name, value]) => {
				if (value !== "" && value !== null) {
					uploadData.append(name, value);
				}
			});
			uploadData.append("profilepic", profilePic);
			uploadData.append("idproof", idProof);
			await axios.post(`${API_BASE_URL}/api/employeereg`, uploadData, { timeout: 180000 });
			setSubmitted(true);
			setFormData(Object.fromEntries(fields.map(({ name }) => [name, ""])));
			setProfilePic(null);
			setProfilePreview("");
			setIdProof(null);
			event.target.reset();
		} catch (error) {
			setSubmitError(error.response?.data?.message || "Unable to register employee. Please try again.");
		} finally {
			inFlight.current = false;
			setLoading(false);
		}
	}

	return (
		<div className="employee-registration">
			<nav className="reg-navbar" aria-label="Main navigation">
				<Link className="brand employee-brand" to="/" aria-label="Fixnear home">
					<span className="employee-brand-icon" aria-hidden="true">F</span>
					<span className="employee-brand-name">
						Fix<span className="employee-brand-highlight">near</span>
					</span>
				</Link>
				<span className="nav-text">Already have an account? <Link to="/login">Login</Link></span>
			</nav>

			<p className="citizen-registration-link">
				Are you a citizen? <Link to="/register">Register here</Link>
			</p>

			<section className="registration-card" aria-labelledby="registration-title">
				<header className="registration-header">
					<p className="registration-eyebrow">TEAM MANAGEMENT</p>
					<h1 id="registration-title">Employee registration</h1>
					<p>
						Choose your authority from the list. It determines which reports
						your department can claim.
					</p>
				</header>

				<form onSubmit={handleSubmit}>
					<div className="registration-grid">
						{fields.map(({ name, label, type, placeholder }) => (
							<label className="registration-field" htmlFor={name} key={name}>
								<span>{label}</span>
								{type === "select" ? (
									<select
										id={name}
										name={name}
										value={formData[name]}
										onChange={handleChange}
										required
										disabled={routingLoading || !!routingError}
									>
										<option value="">
											{routingLoading ? "Loading departments..." : placeholder}
										</option>
										{departments.map((department) => (
											<option value={department} key={department}>
												{department}
											</option>
										))}
									</select>
								) : (
									<input
										id={name}
										name={name}
										type={type}
										value={type === "file" ? undefined : formData[name]}
										onChange={handleChange}
										placeholder={placeholder}
										accept={name === "idproof" ? "image/jpeg,image/png,.pdf" : undefined}
										autoComplete={name === "password" ? "new-password" : name}
										required
									/>
								)}
							</label>
						))}
					</div>
					{routingError && (
						<p className="registration-error" role="alert">
							{routingError}
						</p>
					)}
					<section className="employee-id-section" aria-labelledby="employee-document-heading">
						<h2 id="employee-document-heading">Profile and Identity Verification</h2>
						<div className="employee-upload-grid">
						<div className="upload-card">
							<div className="upload-title">
								<div><h4>Profile Picture</h4><p>Upload an employee photograph</p></div>
								<div className="employee-profile-preview">
									{profilePreview ? (
										<img src={profilePreview} alt="Employee profile preview" />
									) : (
										<span>+</span>
									)}
								</div>
							</div>
							<label className="file-button">
								<span>{profilePic ? "Change Photo" : "Choose Photo"}</span>
								<input
									type="file"
									name="profilepic"
									accept="image/jpeg,image/png,image/webp"
									onChange={handleChange}
									required
									className="file-input"
								/>
							</label>
							{profilePic ? (
								<div className="file-success" role="status" aria-live="polite">
									<div className="file-status">
										<span>✓ Profile picture selected</span>
										<button type="button" onClick={() => {
											setProfilePic(null);
											setProfilePreview("");
											const input = document.querySelector('input[name="profilepic"]');
											if (input) input.value = "";
										}}>Remove</button>
									</div>
									<p>{profilePic.name}</p>
									<small>{(profilePic.size / 1024).toFixed(1)} KB</small>
								</div>
							) : (
								<small className="upload-hint">No photo selected · JPG, PNG or WEBP · Maximum 5 MB</small>
							)}
						</div>
						<div className="upload-card">
							<div className="upload-title">
								<div><h4>Identity Proof</h4><p>Upload a valid employee ID document</p></div>
								<div className="document-icon">ID</div>
							</div>
							<label className="file-button">
								<span>{idProof ? "Change Document" : "Choose Document"}</span>
								<input type="file" name="idproof" accept="image/jpeg,image/png,.pdf" onChange={handleChange} required className="file-input" />
							</label>
							{idProof ? <div className="file-success" role="status" aria-live="polite">
								<div className="file-status"><span>✓ Identity proof selected</span><button type="button" onClick={() => { setIdProof(null); const input = document.querySelector('input[name="idproof"]'); if (input) input.value = ""; }}>Remove</button></div>
								<p>{idProof.name}</p><small>{(idProof.size / 1024).toFixed(1)} KB</small>
							</div> : <small className="upload-hint">No document selected · PDF, JPG or PNG · Maximum 5 MB</small>}
						</div>
						</div>
					</section>

					<button
						className="registration-submit"
						type="submit"
						disabled={loading || routingLoading || !!routingError || departments.length === 0}
					>
						Register employee
					</button>
					{submitted && (
						<p className="registration-success" role="status">
							Employee registered successfully. Awaiting admin verification.
						</p>
					)}
					{submitError && <p className="registration-error" role="alert">{submitError}</p>}
				</form>
			</section>

		</div>
	);
}
