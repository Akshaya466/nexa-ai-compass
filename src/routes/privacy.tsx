import { createFileRoute, Link } from "@tanstack/react-router";

import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/nexa/primitives";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy | Nexa AI Assistant" },
      {
        name: "description",
        content:
          "Nexa AI Assistant Privacy Policy — how we collect, use, store, and protect your information.",
      },
      { property: "og:title", content: "Privacy Policy | Nexa AI Assistant" },
      {
        property: "og:description",
        content:
          "Nexa AI Assistant Privacy Policy — how we collect, use, store, and protect your information.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="space-y-6 max-w-3xl mx-auto px-3 sm:px-6 lg:px-8 py-8 sm:py-12">
      <PageHeader
        eyebrow="Legal"
        title="Privacy Policy"
        description="Last updated: November 1, 2026."
      />

      <Panel title="1. Introduction" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>
          Nexa AI Assistant ("Nexa", "we", "our", or "us") is a personal AI
          student assistant designed to help students organize their academic
          activities, manage projects, explore internships, and access
          AI-powered assistance.
        </p>
        <p>
          This Privacy Policy explains how Nexa collects, uses, stores, and
          protects information when you use our application.
        </p>
      </Panel>

      <Panel title="2. Information We Collect" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>
          Depending on the features you use, Nexa may process the following
          information:
        </p>
        <ul className="list-disc pl-5 my-3 space-y-1 text-foreground/90">
          <li>
            <strong>Account information:</strong> Information associated with
            your account and authentication, such as your user ID and email
            address.
          </li>
          <li>
            <strong>Student information:</strong> Daily routines, tasks,
            courses, projects, internship information, and other details you
            enter.
          </li>
          <li>
            <strong>AI chat information:</strong> Messages and conversation
            history submitted through Nexa's AI Chat feature.
          </li>
          <li>
            <strong>Gmail information:</strong> When you connect Gmail, Nexa
            fetches messages using the Gmail API and filters them using a
            predefined internship-related search query. Relevant message
            metadata is displayed in the application.
          </li>
        </ul>
      </Panel>

      <Panel title="3. How We Use Your Information" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>We use information to:</p>
        <ul className="list-disc pl-5 my-3 space-y-1 text-foreground/90">
          <li>Provide and maintain Nexa's features.</li>
          <li>
            Save and display your academic information and activities.
          </li>
          <li>
            Generate AI responses to messages submitted through the AI Chat
            feature.
          </li>
          <li>
            Identify internship-related emails and display relevant metadata.
          </li>
          <li>Maintain account security and provide account management features.</li>
        </ul>
      </Panel>

      <Panel title="4. Gmail Access and Use" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>
          Nexa uses Google's Gmail API to retrieve internship-related messages
          after you authorize Gmail access.
        </p>
        <ul className="list-disc pl-5 my-3 space-y-1 text-foreground/90">
          <li>
            Nexa uses a predefined search query to filter internship-related
            messages.
          </li>
          <li>
            Relevant message metadata is displayed within Nexa.
          </li>
          <li>
            Gmail message content is processed within the server-side Gmail
            function and is not forwarded to Groq or Nexa's AI Chat service.
          </li>
          <li>
            Gmail access is optional. You can disconnect your Gmail account
            through the application.
          </li>
        </ul>
        <p>
          Nexa's Gmail integration uses the Gmail read-only permission. Nexa
          does not use this permission to send, modify, or delete your emails.
        </p>
      </Panel>

      <Panel title="5. AI Processing" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>
          Nexa's AI Chat feature uses Groq to generate responses.
        </p>
        <p>
          When you submit a message through AI Chat, the relevant chat content
          is sent to the AI service for processing and response generation.
        </p>
        <p>
          Gmail message content fetched by Nexa's Gmail integration is not
          forwarded to Groq.
        </p>
      </Panel>

      <Panel title="6. Data Storage and Security" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>
          Nexa uses its managed backend infrastructure to store application
          data and provide authentication, database, and file-storage services.
        </p>
        <p>
          Gmail connection credentials are encrypted before storage. Security
          measures are used to protect information against unauthorized access.
        </p>
        <p>No online service can guarantee absolute security.</p>
      </Panel>

      <Panel title="7. Data Sharing" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>Nexa does not sell users' personal information.</p>
        <p>
          Information may be processed by third-party services when necessary
          to provide application functionality, including:
        </p>
        <ul className="list-disc pl-5 my-3 space-y-1 text-foreground/90">
          <li>Google, for authentication and Gmail API access.</li>
          <li>Groq, for AI Chat response generation.</li>
          <li>
            Lovable Cloud infrastructure, for application backend, database,
            authentication, and storage services.
          </li>
          <li>Vercel, for application hosting.</li>
        </ul>
        <p>
          These services process information as necessary to provide their
          respective functionality.
        </p>
      </Panel>

      <Panel title="8. Data Retention and Account Deletion" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>Your information is retained as needed to provide Nexa's services.</p>
        <p>
          You can use the account deletion feature in Nexa to request deletion
          of your account and associated application data.
        </p>
        <p>
          Account deletion includes removal of user-owned application records,
          stored files, and saved Gmail connection credentials. Nexa also
          attempts to revoke the associated Google refresh token.
        </p>
        <p>
          You may separately revoke Nexa's Google account access through your
          Google Account settings.
        </p>
      </Panel>

      <Panel title="9. Your Choices and Rights" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>You can:</p>
        <ul className="list-disc pl-5 my-3 space-y-1 text-foreground/90">
          <li>Access and manage information within your account.</li>
          <li>Disconnect your Gmail integration.</li>
          <li>
            Request deletion of your account and associated data.
          </li>
          <li>
            Revoke Google's access to your account through Google Account
            settings.
          </li>
        </ul>
      </Panel>

      <Panel title="10. Children's Privacy" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>
          Nexa is intended for students and general users. It is not
          knowingly designed to collect personal information from children
          under 13 without appropriate authorization.
        </p>
      </Panel>

      <Panel title="11. Changes to This Policy" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>
          We may update this Privacy Policy as Nexa's features or data
          practices change. Updated versions will be published on this page
          with a revised update date.
        </p>
      </Panel>

      <Panel title="12. Contact Us" className="prose prose-sm sm:prose-base lg:prose-lg max-w-none">
        <p>
          For questions, concerns, or requests related to this Privacy Policy,
          contact:
        </p>
        <p className="mt-2">
          <strong>Email:</strong>{" "}
          <a
            href="mailto:akshayakumaris466@gmail.com"
            className="text-primary hover:underline"
          >
            akshayakumaris466@gmail.com
          </a>
        </p>
      </Panel>

      <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          ← Back to home
        </Link>
      </div>
    </div>
  );
}