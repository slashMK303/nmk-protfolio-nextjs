import { NextResponse } from "next/server";

export function proxy(request) {
    const acceptsMarkdown = request.headers
        .get("accept")
        ?.split(",")
        .some((range) => {
            const [mediaType, ...parameters] = range.trim().split(";");
            return mediaType.trim().toLowerCase() === "text/markdown" &&
                !parameters.some((parameter) => /^q\s*=\s*0(?:\.0*)?$/i.test(parameter.trim()));
        });

    if (!["GET", "HEAD"].includes(request.method) || !acceptsMarkdown) {
        return NextResponse.next();
    }

    const url = request.nextUrl.clone();
    url.pathname = "/api/markdown";
    url.search = "";
    url.searchParams.set("path", request.nextUrl.pathname);
    const response = NextResponse.rewrite(url);
    response.headers.set("Vary", "Accept");
    return response;
}

export const config = {
    matcher: ["/", "/works"],
};
