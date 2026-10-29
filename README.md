Nexa — AI-Powered Student Assistant

Nexa is a personal AI-powered student assistant designed to help students organize their daily routines, learning, projects, internships, and personalized information in one place.

The goal of Nexa is to reduce the effort required to manage different aspects of student life by providing a simple interface combined with AI-powered assistance.

✨ Features
🤖 AI Chat

Interact with Nexa using natural language to manage and access student information.

Add, update, and delete information through chat
Get assistance with student-related tasks
Interact with stored application data using natural language
📅 Daily Routine

Manage daily activities and routines in one place.

Create daily tasks and routines
Organize activities by time
View upcoming activities
Track planned tasks
📚 Learning & Courses

Keep track of learning progress and courses.

Add courses
Track course status
Organize learning resources
Manage completed and ongoing learning
💻 Projects

Manage personal and academic projects.

Store project names and details
Save project URLs
Track project progress
Keep project information organized
💼 Internships

Organize internship opportunities in one place.

Store internship information
Track application details
Manage internship status
Keep relevant links and information accessible
📰 Trending AI Topics

Stay updated with current AI and technology news.

Fetch recent AI-related news
Display article information and sources
Access original articles
Keep the section updated with current information
⚙️ User Settings

Manage personal profile information and application preferences.

🛠️ Tech Stack
Technology	Purpose
React	Frontend application
TypeScript	Type-safe development
Tailwind CSS	UI styling
Supabase	Database and backend services
Lovable	AI-assisted application development
Vercel	Deployment
GNews API	Latest AI and technology news
🏗️ Application Structure
Nexa
├── Dashboard
├── AI Chat
├── Daily Routine
├── Learning / Courses
├── Projects
├── Internships
├── Trending Topics
└── Settings

The Dashboard acts as the central place where users can quickly access their important information without navigating through every section.

🔐 Authentication & Data

Nexa uses Supabase for application data and authentication.

User-specific information is stored separately so that each user can manage their own:

Routines
Courses
Projects
Internship information
Profile details

API credentials are handled through environment variables rather than being hardcoded into the application.

🔌 APIs & Integrations
GNews API

Nexa uses the GNews API to retrieve current news related to topics such as:

Artificial Intelligence
Generative AI
Machine Learning
Large Language Models
AI Agents
AI Tools
New AI Models

The API key should be stored securely as an environment variable.

GNEWS_API_KEY=your_api_key_here

Never commit API keys or other secrets to GitHub.

🚀 Getting Started
1. Clone the repository
git clone <your-repository-url>
cd nexa
2. Install dependencies
npm install
3. Configure environment variables

Create a .env file and add the required credentials.

GNEWS_API_KEY=your_api_key_here

Add any required Supabase environment variables used by the project.

4. Start the development server
npm run dev

The application will be available at the local development URL shown in your terminal.

📁 Environment Variables

Do not commit .env files containing secrets.

Example:

GNEWS_API_KEY=
SUPABASE_URL=
SUPABASE_ANON_KEY=

Use the environment variable names required by the current project configuration.

🎯 Project Goals

Nexa is designed around a simple idea:

One intelligent workspace for managing student life.

Instead of using separate applications for routines, courses, projects, internships, and learning resources, Nexa brings these activities together and adds an AI interface for easier interaction.

🔮 Future Improvements

Planned improvements include:

More personalized AI assistance
Smarter routine recommendations
Improved internship discovery and organization
Gmail-based internship email filtering
Personalized learning recommendations
AI-powered project assistance
More integrations with student productivity tools
Improved multi-user capabilities
👩‍💻 Developer

Akshaya Kumari

B.E. Computer Science and Engineering
Velammal College of Engineering and Technology

Interested in Full-Stack Development, AI Applications, and Software Engineering.

📄 License

This project is currently developed as a personal/student project.

License information can be added when the project is ready for public distribution.
