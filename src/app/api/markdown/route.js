import { allProjects, featuredProjects } from "@/data/projects";
import { experiences } from "@/data/experience";

const site = "https://nanangmarvin.my.id";

function projectEntry(project) {
    return [
        `### ${project.title}`,
        project.description,
        `- Demo: ${project.demoLink}`,
        ...(project.githubLink ? [`- Source: ${project.githubLink}`] : []),
    ].join("\n\n");
}

function pageMarkdown(path) {
    if (path === "/") {
        return [
            "# Nanang Marvin Kurniawan",
            "Nanang Marvin Kurniawan is a web developer. This portfolio presents projects, work experience, technical skills, and a contact form.",
            `Original page: ${site}/`,
            "## Featured projects",
            ...featuredProjects.map(projectEntry),
            "## Experience",
            ...experiences.map((experience) =>
                `### ${experience.role} at ${experience.company}\n\n${experience.period}. ${experience.description}`),
            "## Contact and profiles",
            `- Contact form: ${site}/#contact`,
            "- GitHub: https://github.com/slashMK303",
            "- LinkedIn: https://www.linkedin.com/in/nanang-marvin-kurniawan-343a762a9/",
            `- All projects: ${site}/works`,
        ].join("\n\n") + "\n";
    }

    if (path === "/works") {
        return [
            "# Works | Nanang Marvin Kurniawan",
            "Projects presented in the Nanang Marvin Kurniawan portfolio.",
            `Original page: ${site}/works`,
            "## Projects",
            ...allProjects.map(projectEntry),
        ].join("\n\n") + "\n";
    }

    return null;
}

export function GET(request) {
    const url = new URL(request.url);
    // A rewrite keeps the public URL in request.url; direct API calls use the path query.
    const path = url.pathname === "/api/markdown" ? url.searchParams.get("path") : url.pathname;
    const markdown = pageMarkdown(path);

    if (markdown === null) {
        return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    return new Response(markdown, {
        headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            "Cache-Control": "private, no-store",
            "Vary": "Accept",
            "Link": "</llms.txt>; rel=\"describedby\"",
        },
    });
}
