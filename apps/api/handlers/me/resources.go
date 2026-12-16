package me

import (
	"time"

	"app/models"
)

type meta struct {
	CurrentPage int  `json:"current_page"`
	From        *int `json:"from"`
	To          *int `json:"to"`
	PerPage     int  `json:"per_page"`
	LastPage    int  `json:"last_page"`
	Total       int  `json:"total"`
}

type envelope struct {
	Data any  `json:"data"`
	Meta meta `json:"meta"`
}

type sourceSummary struct {
	ID           int64               `json:"id"`
	Name         string              `json:"name"`
	URL          string              `json:"url"`
	Country      string              `json:"country"`
	HealthStatus models.HealthStatus `json:"health_status"`
}

type scholarshipSummary struct {
	ID         int64                    `json:"id"`
	Slug       string                   `json:"slug"`
	Name       string                   `json:"name"`
	Provider   string                   `json:"provider"`
	Country    string                   `json:"country"`
	Level      models.Level             `json:"level"`
	Funding    models.Funding           `json:"funding"`
	Status     models.ScholarshipStatus `json:"status"`
	DeadlineAt *time.Time               `json:"deadline_at"`
	URL        *string                  `json:"url"`
	Source     *sourceSummary           `json:"source"`
}

type applicationProgress struct {
	Total    int `json:"total"`
	Ready    int `json:"ready"`
	Uploaded int `json:"uploaded"`
	Missing  int `json:"missing"`
	Draft    int `json:"draft"`
}

type applicationDocument struct {
	ID          int64                 `json:"id"`
	DocumentID  int64                 `json:"document_id"`
	Name        string                `json:"name"`
	IsRequired  bool                  `json:"is_required"`
	Description *string               `json:"description"`
	Status      models.DocumentStatus `json:"status"`
	FilePath    *string               `json:"file_path"`
	Note        *string               `json:"note"`
	UpdatedAt   time.Time             `json:"updated_at"`
}

type applicationResource struct {
	ID          int64                    `json:"id"`
	Status      models.ApplicationStatus `json:"status"`
	CurrentStep *int                     `json:"current_step"`
	Notes       *string                  `json:"notes"`
	AppliedAt   *time.Time               `json:"applied_at"`
	CreatedAt   time.Time                `json:"created_at"`
	UpdatedAt   time.Time                `json:"updated_at"`
	Scholarship scholarshipSummary       `json:"scholarship"`
	Progress    applicationProgress      `json:"progress"`
	Documents   []applicationDocument    `json:"documents,omitempty"`
}

func serializeDocument(document models.UserDocument) applicationDocument {
	resource := applicationDocument{
		ID:         document.ID,
		DocumentID: document.DocumentID,
		Status:     document.Status,
		FilePath:   document.FilePath,
		Note:       document.Note,
		UpdatedAt:  document.UpdatedAt,
	}
	if document.DocumentRequirement != nil {
		resource.Name = document.DocumentRequirement.Name
		resource.IsRequired = document.DocumentRequirement.IsRequired
		resource.Description = document.DocumentRequirement.Description
	}

	return resource
}
