// Cover Letter Template for Typst
// Generates a professional one-page cover letter

// ============================================================
// CONFIGURATION
// ============================================================
#set page(
  margin: (left: 2.5cm, right: 2.5cm, top: 2cm, bottom: 2cm),
  size: "a4"
)

#set text(
  font: "Inter",
  size: 11pt,
  line-height: 1.5,
  fill: rgb("#1f2937")
)

#set par(justify: true, spacing: 6pt)

// Color definitions
#let primary-color = rgb("#2563eb")
#let secondary-color = rgb("#475569")
#let muted-color = rgb("#94a3b8")

// ============================================================
// HELPER FUNCTIONS
// ============================================================
#let escape(text) = {
  if text == none { return "" }
  replace(text, "\\", "\\\\")
    .replace("#", "\\#")
    .replace("$", "\\$")
    .replace("@", "\\@")
    .replace("%", "\\%")
    .replace("_", "\\_")
    .replace("~", "\\~")
    .replace("^", "\\^")
    .replace("{", "\\{")
    .replace("}", "\\}")
}

// ============================================================
// COVER LETTER CONTENT (injected from Python)
// ============================================================
// Variables injected by Python:
// - cl_company: Company name
// - cl_role: Role title
// - cl_body: Cover letter body text
// - cl_sender_name: Sender name (Talel Laarif)
// - cl_sender_email: Sender email
// - cl_sender_phone: Sender phone
// - cl_sender_linkedin: LinkedIn URL
// - cl_sender_github: GitHub URL
// - cl_date: Current date (formatted)

// ============================================================
// DOCUMENT STARTS HERE
// ============================================================

// Header with sender info
{
  align(left)[
    #text(size: 12pt, weight: 700, fill: primary-color)[Talel Laarif] \\
    #v(2pt)
    #text(size: 10pt, fill: secondary-color)[
      talellaarif50@gmail.com | +216 93 810 188 | Tunis, Tunisia \\
      linkedin.com/in/laarif-talel | github.com/talelas
    ]
  ]
  
  #v(4pt)
  #line(length: 100%, stroke: 0.5pt + primary-color)
  #v(12pt)
}

// Date
#align(right)[
  #text(size: 10pt, fill: secondary-color)[
    #datetime.today().strftime("%B %d, %Y")
  ]
]

#v(12pt)

// Salutation
Hiring Team,

#v(12pt)

// Cover letter body (injected from Python)
#let body = cl_body
#for paragraph in body.split("\n\n") {
  #if paragraph.strip() != "" {
    #escape(paragraph.strip())
    #v(12pt)
  }
}

#v(16pt)

// Closing
Best regards,

#v(16pt)

#text(weight: 700)[Talel Laarif]
#v(4pt)
talellaarif50@gmail.com | +216 93 810 188
#v(2pt)
linkedin.com/in/laarif-talel | github.com/talelas

// ============================================================
// END OF DOCUMENT
// ============================================================