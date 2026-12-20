// ATS-Compatible CV Template for Typst
// Generates a clean, professional one-page CV

// ============================================================
// CONFIGURATION
// ============================================================
#set page(
  margin: (left: 2cm, right: 2cm, top: 1.5cm, bottom: 1.5cm),
  size: "a4"
)

#set text(
  font: "Inter",
  size: 10.5pt,
  line-height: 1.4,
  fill: rgb("#1f2937")
)

#set par(justify: true, spacing: 4pt)

// Color definitions
#let primary-color = rgb("#2563eb")
#let secondary-color = rgb("#475569")
#let muted-color = rgb("#94a3b8")
#let accent-color = rgb("#22c55e")

// ============================================================
// HELPER FUNCTIONS
// ============================================================

// Escape special characters for Typst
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
// CV DATA (injected from Python)
// ============================================================
// The following variables are injected by the Python generator:
// - cv_name, cv_email, cv_phone, cv_location, cv_linkedin, cv_github
// - cv_summary
// - cv_skills (list of dicts with category and skills)
// - cv_experience (list of dicts with title, company, location, start_date, end_date, description, technologies)
// - cv_education (list of dicts with degree, institution, location, graduation_date, details)
// - cv_projects (list of dicts with name, description, technologies, url, highlights)
// - cv_publications (list of dicts with title, venue, date, authors, url)
// - cv_languages (list of dicts with language, proficiency)
// - cv_cover_letter (optional)

// ============================================================
// DOCUMENT STARTS HERE
// ============================================================

// ============================================================
// HEADER
// ============================================================
{
  // Header with name and contact info
  align(center)[
    #text(size: 22pt, weight: 700, fill: primary-color)[Talel Laarif] \\
    #v(4pt)
    #text(size: 9pt, fill: secondary-color)[
      talellaarif50@gmail.com | +216 93 810 188 | Tunis, Tunisia | 
      linkedin.com/in/laarif-talel | github.com/talelas
    ]
  ]
  
  #v(4pt)
  #line(length: 100%, stroke: 0.5pt + primary-color)
  #v(8pt)
}

// ============================================================
// SUMMARY
// ============================================================
#show heading.where(level: 1): it => [
  #set text(size: 12pt, weight: 700, fill: primary-color)
  #set par(spacing: 4pt)
  it
  #v(2pt)
  #line(length: 100%, stroke: 0.5pt + primary-color)
  #v(4pt)
]

= Summary
cv_summary

// ============================================================
// TECHNICAL SKILLS
// ============================================================
= Technical Skills

#for category in cv_skills {
  #if category.skills.length > 0 {
    #set par(spacing: 2pt)
    *#escape(category.category)*: #escape(category.skills.join(", "))
    #v(4pt)
  }
}

// ============================================================
// EXPERIENCE
// ============================================================
= Experience

#for exp in cv_experience {
  = #escape(exp.title) at #escape(exp.company) (#escape(exp.location)) { #escape(exp.start_date) -- #escape(exp.end_date) }
  
  #if exp.technologies.length > 0 {
    *Technologies:* #escape(exp.technologies.join(", "))
    #v(2pt)
  }
  
  #for desc in exp.description {
    - #escape(desc)
  }
  #v(6pt)
}

// ============================================================
// EDUCATION
// ============================================================
= Education

#for edu in cv_education {
  -*#escape(edu.degree)*, #escape(edu.institution) (#escape(edu.location)) -- #escape(edu.graduation_date)
  #if edu.details != none and edu.details != "" {
    #v(2pt)
    #text(size: 9pt, fill: secondary-color)[#escape(edu.details)]
  }
  #v(4pt)
}

// ============================================================
// KEY PROJECTS
// ============================================================
= Key Projects

#for proj in cv_projects {
  = #escape(proj.name)
  
  #escape(proj.description)
  #v(2pt)
  
  #if proj.technologies.length > 0 {
    *Technologies:* #escape(proj.technologies.join(", "))
    #v(2pt)
  }
  
  #if proj.highlights.length > 0 {
    #for highlight in proj.highlights {
      - #escape(highlight)
    }
    #v(2pt)
  }
  
  #if proj.url != none and proj.url != "" {
    *URL:* #link(proj.url)[#escape(proj.url)]
    #v(2pt)
  }
  #v(4pt)
}

// ============================================================
// PUBLICATIONS
// ============================================================
#if cv_publications.length > 0 {
  = Publications
  
  #for pub in cv_publications {
    -*#escape(pub.title)* (#escape(pub.venue), #escape(pub.date))
    
    #if pub.authors.length > 0 {
      *Authors:* #escape(pub.authors.join(", "))
      #v(2pt)
    }
    
    #if pub.url != none and pub.url != "" {
      *URL:* #link(pub.url)[#escape(pub.url)]
      #v(2pt)
    }
    #v(4pt)
  }
}

// ============================================================
// LANGUAGES
// ============================================================
= Languages

#for lang in cv_languages {
  - #escape(lang.language): #escape(lang.proficiency)
}

// ============================================================
// COVER LETTER (if present)
// ============================================================
#if cv_cover_letter != none and cv_cover_letter != "" {
  #pagebreak()
  
  = Cover Letter
  
  #v(8pt)
  
  #set par(line-height: 1.6)
  
  #let letter = cv_cover_letter
  
  // Split into paragraphs and render each
  #for paragraph in letter.split("\n\n") {
    #if paragraph.strip() != "" {
      #escape(paragraph.strip())
      #v(8pt)
    }
  }
  
  #v(16pt)
  
  #line(length: 100%, stroke: 0.5pt + primary-color)
  #v(8pt)
  
  *Best regards,*
  #v(8pt)
  #text(weight: 700)[Talel Laarif]
  #v(4pt)
  talellaarif50@gmail.com | +216 93 810 188
  #v(2pt)
  linkedin.com/in/laarif-talel | github.com/talelas

// ============================================================
// END OF DOCUMENT
// ============================================================