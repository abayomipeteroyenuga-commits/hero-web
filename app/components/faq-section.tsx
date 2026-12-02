"use client";

import { useState } from "react";

const questions = [
  {
    question: "What age groups and classes does Hero of Knowledge School serve?",
    answer: "The school provides Creche, Nursery and Primary education. If you are unsure which class is suitable for your child, contact the school and the team can guide you."
  },
  {
    question: "How do I apply for admission?",
    answer: "Start by completing the online admission enquiry form on this website. When you submit it, your details are prepared in WhatsApp so you can send your enquiry directly to the school at 08037068251. The school will guide you on availability and the next steps."
  },
  {
    question: "Does submitting the online form mean my child has been admitted?",
    answer: "No. The form is an initial enquiry, not a confirmed admission or a place reservation. Admission is subject to the school's confirmation and completion of its current enrolment process."
  },
  {
    question: "Can I visit the school before making a decision?",
    answer: "Yes, parents and guardians can contact the school to discuss arranging a visit at a suitable time. Please confirm the appointment with the school before coming."
  },
  {
    question: "How can I find out about school fees?",
    answer: "Fees and payment arrangements should be confirmed directly with the school because the approved information may change. Contact the school on 08037068251 for the latest details."
  },
  {
    question: "Which documents are required for admission?",
    answer: "The school will provide the current list of required documents when you make an admission enquiry. Please confirm the requirements with the admissions team before preparing or submitting documents."
  },
  {
    question: "Where can I get the current term dates and resumption information?",
    answer: "Term dates, holidays and resumption information should be confirmed with the school office. Contact 08037068251 for the latest approved schedule."
  },
  {
    question: "How can I contact Hero of Knowledge School?",
    answer: "Call or WhatsApp 08037068251. You can also use the Contact page on this website to find the school's location and other contact information."
  }
];

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return <section className="faq-section" aria-label="Frequently asked questions">
    <div className="faq-intro">
      <span className="eyebrow">HERE TO HELP</span>
      <h2>Answers to help your family take the next step.</h2>
      <p>Find guidance about admissions, school visits and important information for parents and guardians.</p>
    </div>
    <div className="faq-list">
      {questions.map((item, index) => (
        <article className={openIndex === index ? "faq-item is-open" : "faq-item"} key={item.question}>
          <button className="faq-question" type="button" aria-expanded={openIndex === index} onClick={() => setOpenIndex(openIndex === index ? null : index)}>
            <span className="faq-number">{String(index + 1).padStart(2, "0")}</span>
            <span>{item.question}</span>
            <span className="faq-toggle" aria-hidden="true">{openIndex === index ? "−" : "+"}</span>
          </button>
          {openIndex === index && <div className="faq-answer"><p>{item.answer}</p></div>}
        </article>
      ))}
    </div>
    <div className="faq-cta">
      <div><strong>Still have a question?</strong><p>Our school team will be happy to guide you.</p></div>
      <a className="button button-primary" href="https://wa.me/2348037068251" target="_blank" rel="noreferrer">CHAT WITH THE SCHOOL ↗</a>
    </div>
  </section>;
}
