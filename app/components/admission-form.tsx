"use client";

import { useState } from "react";

const inputClass = "admission-field";

export default function AdmissionForm() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const fields = [
      ["Parent / Guardian", "parentName"],
      ["Phone number", "phone"],
      ["Email", "email"],
      ["Child's full name", "childName"],
      ["Date of birth", "dob"],
      ["Gender", "gender"],
      ["Class applying for", "class"],
      ["Previous school", "previousSchool"],
      ["Home address", "address"],
      ["Additional information", "message"],
    ];
    const message = [
      "NEW ADMISSION ENQUIRY",
      "Hero of Knowledge School",
      "",
      ...fields.map(([label, key]) => `${label}: ${String(values.get(key) || "Not provided")}`),
    ].join("\n");
    const whatsappUrl = `https://wa.me/2348037068251?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    setSubmitted(true);
    form.reset();
  }

  return <section className="admission-form-section">
    <div className="admission-form-intro">
      <span className="eyebrow">ONLINE ADMISSION ENQUIRY</span>
      <h2>Start your child's <em>journey with us.</em></h2>
      <p>Complete the form below. Your enquiry will be prepared in WhatsApp so you can send it directly to the school admissions team.</p>
      <div className="admission-note"><strong>Please note:</strong> Submitting an enquiry does not guarantee admission or reserve a place. The school will contact you to discuss availability and the next steps.</div>
    </div>
    <form className="admission-form" onSubmit={handleSubmit}>
      <div className="admission-form-heading"><span>01</span><div><h3>Parent or guardian details</h3><p>How can the school contact you?</p></div></div>
      <div className="admission-fields">
        <label>Full name <input className={inputClass} name="parentName" autoComplete="name" required placeholder="Parent or guardian's full name" /></label>
        <label>Phone number <input className={inputClass} name="phone" type="tel" autoComplete="tel" required placeholder="e.g. 080..." /></label>
        <label>Email address <input className={inputClass} name="email" type="email" autoComplete="email" placeholder="you@example.com" /></label>
        <label className="admission-wide">Home address <textarea className={inputClass} name="address" rows={2} required placeholder="Enter your residential address" /></label>
      </div>
      <div className="admission-form-heading"><span>02</span><div><h3>Child's details</h3><p>Tell us about the child you wish to enrol.</p></div></div>
      <div className="admission-fields">
        <label>Child's full name <input className={inputClass} name="childName" required placeholder="Child's full name" /></label>
        <label>Date of birth <input className={inputClass} name="dob" type="date" required /></label>
        <label>Gender <select className={inputClass} name="gender" required defaultValue=""><option value="" disabled>Select gender</option><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label>
        <label>Class applying for <select className={inputClass} name="class" required defaultValue=""><option value="" disabled>Select class</option><option>Creche</option><option>Nursery 1</option><option>Nursery 2</option><option>Nursery 3</option><option>Primary 1</option><option>Primary 2</option><option>Primary 3</option><option>Primary 4</option><option>Primary 5</option><option>Primary 6</option><option>Not sure — please advise</option></select></label>
        <label className="admission-wide">Previous school (if any) <input className={inputClass} name="previousSchool" placeholder="Name of previous school, or leave blank" /></label>
        <label className="admission-wide">Additional information <textarea className={inputClass} name="message" rows={3} placeholder="Anything you would like the admissions team to know (optional)" /></label>
      </div>
      <label className="admission-consent"><input type="checkbox" required /> <span>I confirm that the information provided is accurate and agree that the school may contact me about this admission enquiry.</span></label>
      <button className="button button-primary admission-submit" type="submit">CONTINUE TO WHATSAPP <span>↗</span></button>
      {submitted && <p className="admission-success" role="status">Your form is ready. Complete the send action in WhatsApp to deliver your enquiry to the school.</p>}
      <p className="admission-privacy">Your form details are transferred to WhatsApp only when you continue and send the message. Please do not include sensitive medical or financial information here.</p>
    </form>
  </section>;
}
