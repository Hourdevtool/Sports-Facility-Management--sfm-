export type AnnouncementAttachmentKind = "image" | "pdf";

export interface AnnouncementAuthorDTO {
  readonly id: string;
  readonly fullName: string;
  readonly username: string;
  readonly committeePosition: string | null;
}

export interface AnnouncementAttachmentDTO {
  readonly id: number;
  readonly filePath: string;
  readonly fileName: string;
  readonly kind: AnnouncementAttachmentKind;
  readonly uploadedAt: string | null;
}

export interface AnnouncementItemDTO {
  readonly id: string;
  readonly descriptionHtml: string;
  readonly plainText: string;
  readonly createdAt: string;
  readonly author: AnnouncementAuthorDTO;
  readonly attachments: readonly AnnouncementAttachmentDTO[];
}

export interface PublicAnnouncementItemDTO {
  readonly id: string;
  readonly descriptionHtml: string;
  readonly plainText: string;
  readonly createdAt: string;
  readonly categoryLabel: string;
  readonly attachments: readonly AnnouncementAttachmentDTO[];
}

export interface UploadedAnnouncementFileDTO {
  readonly filePath: string;
  readonly fileName: string;
  readonly kind: AnnouncementAttachmentKind;
}

export interface CreateAnnouncementInput {
  readonly descriptionHtml: string;
  readonly filePaths: readonly string[];
}

export interface UpdateAnnouncementInput {
  readonly descriptionHtml: string;
  readonly filePaths: readonly string[];
}

export interface AnnouncementLocalDraft {
  readonly descriptionHtml: string;
  readonly attachments: readonly UploadedAnnouncementFileDTO[];
  readonly savedAt: string;
}

export type AnnouncementMediaFilter = "all" | "images" | "documents";

export interface AnnouncementStarterTemplate {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly icon: "maintenance" | "activity" | "schedule";
  readonly html: string;
}
