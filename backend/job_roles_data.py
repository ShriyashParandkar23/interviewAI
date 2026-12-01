from models import JobRole

JOB_ROLES: list[JobRole] = [
    JobRole(
        id="frontend-developer",
        title="Frontend Developer",
        level="Mid-level",
        duration="30 min",
        icon="code",
        description=(
            "Build responsive, accessible user interfaces with React. Focus "
            "on component architecture, state management, and performance."
        ),
        skills=["React", "JavaScript", "CSS", "Accessibility"],
    ),
    JobRole(
        id="backend-developer",
        title="Backend Developer",
        level="Mid-level",
        duration="35 min",
        icon="server",
        description=(
            "Design and maintain scalable APIs and services. Focus on data "
            "modeling, system design, and reliability."
        ),
        skills=["Node.js", "REST APIs", "Databases", "System Design"],
    ),
    JobRole(
        id="fullstack-developer",
        title="Full Stack Developer",
        level="Senior",
        duration="40 min",
        icon="layers",
        description=(
            "Own features end-to-end across the stack, from database "
            "schema to the user-facing UI."
        ),
        skills=["React", "Node.js", "SQL", "System Design"],
    ),
    JobRole(
        id="data-scientist",
        title="Data Scientist",
        level="Mid-level",
        duration="35 min",
        icon="chart",
        description=(
            "Analyze data, build predictive models, and communicate "
            "insights that drive product decisions."
        ),
        skills=["Python", "Statistics", "ML", "SQL"],
    ),
    JobRole(
        id="ml-engineer",
        title="Machine Learning Engineer",
        level="Senior",
        duration="40 min",
        icon="cpu",
        description=(
            "Design, train, and deploy ML models in production. Focus on "
            "MLOps, model evaluation, and scalability."
        ),
        skills=["Python", "PyTorch", "MLOps", "Model Evaluation"],
    ),
    JobRole(
        id="devops-engineer",
        title="DevOps Engineer",
        level="Mid-level",
        duration="30 min",
        icon="cube",
        description=(
            "Automate infrastructure and deployment pipelines. Focus on "
            "CI/CD, containerization, and observability."
        ),
        skills=["CI/CD", "Docker", "Kubernetes", "Cloud"],
    ),
    JobRole(
        id="product-manager",
        title="Product Manager",
        level="Mid-level",
        duration="30 min",
        icon="chat",
        description=(
            "Define product strategy, prioritize roadmaps, and work "
            "cross-functionally to ship features that matter."
        ),
        skills=["Roadmapping", "Stakeholder Mgmt", "Analytics", "Strategy"],
    ),
    JobRole(
        id="ux-designer",
        title="UI/UX Designer",
        level="Mid-level",
        duration="30 min",
        icon="pen",
        description=(
            "Design intuitive, accessible user experiences from research "
            "through high-fidelity prototypes."
        ),
        skills=["Figma", "User Research", "Prototyping", "Accessibility"],
    ),
]
