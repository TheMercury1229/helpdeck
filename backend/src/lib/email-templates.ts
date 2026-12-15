export interface OrgInvitationEmailTemplateInput {
    organizationName: string;
    invitedByName: string;
    invitedByEmail: string;
    role: string;
    inviteLink: string;
    expiresAt?: Date | string;
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatRoleLabel(role: string): string {
    return role
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => (part.toLowerCase() === "owner" ? "Owner" : "Member"))
        .join(", ");
}

function formatExpiry(expiresAt?: Date | string): string {
    if (!expiresAt) {
        return "in 48 hours";
    }
    const date = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
    if (Number.isNaN(date.getTime())) {
        return "in 48 hours";
    }
    return `on ${date.toUTCString()}`;
}

export function renderOrgInvitationEmailTemplate(
    input: OrgInvitationEmailTemplateInput,
): {
    subject: string;
    htmlContent: string;
    textContent: string;
} {
    const safeOrgName = escapeHtml(input.organizationName);
    const safeInviterName = escapeHtml(input.invitedByName || input.invitedByEmail);
    const safeInviterEmail = escapeHtml(input.invitedByEmail);
    const roleLabel = formatRoleLabel(input.role);
    const safeRole = escapeHtml(roleLabel);
    const safeLink = escapeHtml(input.inviteLink);
    const expiryText = formatExpiry(input.expiresAt);
    const safeExpiry = escapeHtml(expiryText);

    const subject = `You're invited to join ${input.organizationName} on HelpDeck`;

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 20px;border-bottom:1px solid #f5f5f4;">
                <span style="display:inline-block;font-size:14px;font-weight:700;letter-spacing:-0.01em;color:#b45309;">HelpDeck</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;">
                <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;font-weight:600;color:#1c1917;">
                  Join ${safeOrgName}
                </h1>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#57534e;">
                  <strong style="color:#1c1917;">${safeInviterName}</strong> (${safeInviterEmail}) invited you to join <strong style="color:#1c1917;">${safeOrgName}</strong> as a <strong style="color:#1c1917;">${safeRole}</strong>.
                </p>
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                  <tr>
                    <td align="center" style="border-radius:9999px;background-color:#b45309;">
                      <a href="${safeLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:9999px;">
                        View &amp; Accept Invitation
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#78716c;">
                  If the button above doesn&apos;t work, copy and paste this URL into your browser:
                </p>
                <p style="margin:0 0 20px;font-size:12px;line-height:1.5;word-break:break-all;color:#44403c;background-color:#fafaf9;padding:10px 12px;border-radius:8px;border:1px solid #e7e5e4;">
                  <a href="${safeLink}" style="color:#b45309;text-decoration:underline;">${safeLink}</a>
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;color:#78716c;">
                  This invitation expires ${safeExpiry}. If you weren&apos;t expecting this invitation, you can safely ignore this email.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px;background-color:#fafaf9;border-top:1px solid #e7e5e4;font-size:12px;color:#78716c;">
                Sent by HelpDeck
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    const textContent = [
        `You're invited to join ${input.organizationName} on HelpDeck`,
        "",
        `${input.invitedByName || input.invitedByEmail} (${input.invitedByEmail}) invited you to join ${input.organizationName} as a ${roleLabel}.`,
        "",
        `Accept or decline the invitation here: ${input.inviteLink}`,
        "",
        `This invitation expires ${expiryText}. If you weren't expecting this email, you can ignore it.`,
    ].join("\n");

    return {
        subject,
        htmlContent,
        textContent,
    };
}
