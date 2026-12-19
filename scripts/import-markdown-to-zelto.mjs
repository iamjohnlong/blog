#!/usr/bin/env node
/**
 * Imports content/posts/*.md into the Zelto project "blog" as published Post entries.
 *
 * Usage:
 *   node scripts/import-markdown-to-zelto.mjs                  # project + schema + posts
 *   node scripts/import-markdown-to-zelto.mjs --create-token   # also a read token in .env.local
 *
 * Environment (all optional):
 *   ZELTO_URL         HTTP actions URL; default https://decisive-cardinal-585.convex.site
 *   ZELTO_CONVEX_URL  Convex URL; default: ZELTO_URL with .convex.site → .convex.cloud
 *   ZELTO_USERNAME    Studio user; default "owner"
 *   ZELTO_PASSWORD    its password; default: macOS Keychain, service
 *                       "Tessera cms.johnjlong.com" (the item's name from before the rename to
 *                       Zelto), account ZELTO_USERNAME
 *
 * Signs in once, then:
 *   1. creates the project "blog" (Blog) when it's missing;
 *   2. applies the schema through a changeset (source "code"): the Post model and the Gallery and
 *      GalleryImage components, adding only the models and fields that are missing;
 *   3. for each post whose slug isn't in Zelto yet: imports its cover and gallery images into
 *      the asset library from their URLs (alt text from the caption or title), creates the entry
 *      and publishes it. Posts already there are skipped (published if they're only drafts);
 *   4. with --create-token: creates the API token "Blog site (published, read-only)" on the
 *      main environment (content:read, PUBLISHED only) and writes ZELTO_URL and ZELTO_TOKEN
 *      into .env.local. The token is never printed.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import matter from "gray-matter";

const api = anyApi;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const postsDir = path.join(root, "content/posts");
const envFile = path.join(root, ".env.local");

const PROJECT_SLUG = "blog";
const PROJECT_NAME = "Blog";
const LOCALE = "en";
const TOKEN_NAME = "Blog site (published, read-only)";

const siteUrl = process.env.ZELTO_URL ?? "https://decisive-cardinal-585.convex.site";
const convexUrl = process.env.ZELTO_CONVEX_URL ?? siteUrl.replace(/\.convex\.site\/?$/, ".convex.cloud");
const username = process.env.ZELTO_USERNAME ?? "owner";
const createToken = process.argv.includes("--create-token");

function readPassword() {
  if (process.env.ZELTO_PASSWORD) return process.env.ZELTO_PASSWORD;
  return execFileSync(
    "security",
    ["find-generic-password", "-a", username, "-s", "Tessera cms.johnjlong.com", "-w"],
    { encoding: "utf8" },
  ).trim();
}

const client = new ConvexHttpClient(convexUrl);
const session = await client.mutation(api.auth.signInWithUsernamePassword, {
  username,
  password: readPassword(),
});
if (session.status !== "complete") {
  throw new Error(`Sign-in failed: ${JSON.stringify(session.userError ?? session.status)}`);
}
client.setAuth(session.tokens.accessToken);

// 1. Project and environment.
const projects = await client.query(api.projects.list, {});
let project = projects.find((candidate) => candidate.slug === PROJECT_SLUG);
if (!project) {
  await client.mutation(api.projects.create, { name: PROJECT_NAME, slug: PROJECT_SLUG });
  project = (await client.query(api.projects.getBySlug, { slug: PROJECT_SLUG })).project;
  console.log(`Created project ${PROJECT_SLUG}`);
}
const environments = await client.query(api.environments.listByProject, { projectId: project._id });
const environment = environments.find((candidate) => candidate.apiId === "main");
if (!environment) throw new Error(`Project ${PROJECT_SLUG} has no main environment`);
const environmentId = environment._id;

// 2. Schema.
const newId = (prefix) => {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  return `${prefix}_${Array.from(randomBytes(12), (byte) => alphabet[byte % alphabet.length]).join("")}`;
};

const field = (apiId, displayName, type, extra = {}) => ({
  id: newId("fld"),
  apiId,
  displayName,
  type,
  list: false,
  required: false,
  unique: false,
  localized: false,
  visibility: "readWrite",
  filterable: false,
  searchable: false,
  ...extra,
});

const { snapshot } = await client.query(api.models.getSnapshot, { environmentId });
const existing = (apiId) => snapshot.models.find((model) => model.apiId === apiId);
const modelId = (apiId) => existing(apiId)?.id ?? newId("mdl");
const ids = { GalleryImage: modelId("GalleryImage"), Gallery: modelId("Gallery"), Post: modelId("Post") };

const titleField = existing("Post")?.fields.find((candidate) => candidate.apiId === "title") ??
  field("title", "Title", "string", { required: true, filterable: true, searchable: true });

const desired = [
  {
    id: ids.GalleryImage,
    apiId: "GalleryImage",
    pluralApiId: "GalleryImages",
    displayName: "Gallery image",
    kind: "component",
    fields: [
      field("image", "Image", "asset", { required: true, config: { allowedMimeTypes: ["image/*"] } }),
      field("caption", "Caption", "string"),
    ],
  },
  {
    id: ids.Gallery,
    apiId: "Gallery",
    pluralApiId: "Galleries",
    displayName: "Gallery",
    description: "Images shown beside a [section:name]…[/section] block of the body.",
    kind: "component",
    fields: [
      field("name", "Name", "string", {
        required: true,
        description: "The name the body's [section:name] marker refers to.",
      }),
      field("images", "Images", "component", {
        list: true,
        config: { allowedComponentIds: [ids.GalleryImage] },
      }),
    ],
  },
  {
    id: ids.Post,
    apiId: "Post",
    pluralApiId: "Posts",
    displayName: "Post",
    kind: "model",
    titleFieldId: titleField.id,
    fields: [
      titleField,
      field("slug", "Slug", "slug", {
        required: true,
        unique: true,
        filterable: true,
        config: { slugSourceFieldId: titleField.id },
      }),
      field("date", "Date", "date", { required: true, filterable: true }),
      field("description", "Description", "text", { searchable: true }),
      field("coverImage", "Cover image", "asset", { config: { allowedMimeTypes: ["image/*"] } }),
      field("galleries", "Galleries", "component", {
        list: true,
        config: { allowedComponentIds: [ids.Gallery] },
      }),
      field("body", "Body", "markdown", {
        searchable: true,
        description: "Markdown. [section:name] … [/section] shows the text beside the gallery with that name.",
      }),
    ],
  },
];

const ops = [];
for (const model of desired) {
  const current = existing(model.apiId);
  if (!current) {
    ops.push({ op: "createModel", model });
    continue;
  }
  for (const wanted of model.fields) {
    if (!current.fields.some((candidate) => candidate.apiId === wanted.apiId)) {
      ops.push({ op: "addField", modelId: current.id, field: wanted });
    }
  }
}
if (ops.length > 0) {
  const changesetId = await client.mutation(api.changesets.propose, {
    environmentId,
    title: "Blog schema (import-markdown-to-zelto)",
    source: "code",
    ops,
  });
  const { schemaVersion } = await client.mutation(api.changesets.apply, {
    changesetId,
    confirmDestructive: false,
  });
  console.log(`Applied ${ops.length} schema change(s); schema version ${schemaVersion}`);
} else {
  console.log("Schema is up to date");
}

// 3. Posts.
const assetCache = new Map();
async function importAsset(url, alt) {
  const cached = assetCache.get(url);
  if (cached) return cached;
  const { assetId } = await client.action(api.assets.importFromUrl, { environmentId, url });
  if (alt) await client.mutation(api.assets.update, { assetId, locale: LOCALE, alt });
  assetCache.set(url, assetId);
  return assetId;
}

const files = fs
  .readdirSync(postsDir)
  .filter((file) => file.endsWith(".md"))
  .sort();
for (const file of files) {
  const slug = file.replace(/\.md$/, "");
  const { data, content } = matter(fs.readFileSync(path.join(postsDir, file), "utf8"));

  const found = await client.query(api.entries.list, {
    environmentId,
    modelApiId: "Post",
    stage: "DRAFT",
    locale: LOCALE,
    paginationOpts: { numItems: 1, cursor: null },
    where: { field: "slug", op: "eq", value: slug },
  });
  const entry = found.page[0];
  if (entry) {
    if (!entry.documentInStages.includes("PUBLISHED")) {
      await client.mutation(api.entries.publish, { entryId: entry.id });
      console.log(`Published existing draft ${slug}`);
    } else {
      console.log(`Skipped ${slug} (already in Zelto)`);
    }
    continue;
  }

  const title = data.title ?? slug;
  const date = data.date instanceof Date ? data.date.toISOString().slice(0, 10) : String(data.date ?? "");
  const galleries = [];
  for (const [name, images] of Object.entries(data.galleries ?? {})) {
    if (!Array.isArray(images)) continue;
    const items = [];
    for (const image of images) {
      const { src, caption, alt } = typeof image === "string" ? { src: image } : image;
      items.push({
        component: "GalleryImage",
        data: { image: await importAsset(src, alt ?? caption ?? title), caption: caption ?? null },
      });
    }
    galleries.push({ component: "Gallery", data: { name, images: items } });
  }

  const entryId = await client.mutation(api.entries.create, {
    environmentId,
    modelApiId: "Post",
    locale: LOCALE,
    data: {
      title,
      slug,
      date,
      description: data.description ?? "",
      coverImage: data.image ? await importAsset(data.image, title) : null,
      galleries,
      body: content,
    },
  });
  await client.mutation(api.entries.publish, { entryId });
  console.log(`Imported and published ${slug} (${assetCache.size} assets so far)`);
}

// 4. Read token.
if (createToken) {
  const tokens = await client.query(api.apiTokens.list, { projectId: project._id });
  const envText = fs.existsSync(envFile) ? fs.readFileSync(envFile, "utf8") : "";
  const old = tokens.find((token) => token.name === TOKEN_NAME && token.environmentId === environmentId);
  if (old && /^ZELTO_TOKEN=.+/m.test(envText)) {
    console.log(`Token "${TOKEN_NAME}" exists and .env.local has ZELTO_TOKEN; left as is`);
  } else {
    // A token's secret is shown only once: replace a token whose secret isn't in .env.local.
    if (old) await client.mutation(api.apiTokens.revoke, { tokenId: old._id });
    const { token } = await client.mutation(api.apiTokens.create, {
      environmentId,
      name: TOKEN_NAME,
      permissions: ["content:read"],
      stages: ["PUBLISHED"],
    });
    const values = { ZELTO_URL: siteUrl, ZELTO_TOKEN: token };
    let next = envText;
    for (const [key, value] of Object.entries(values)) {
      const line = `${key}=${value}`;
      const pattern = new RegExp(`^${key}=.*$`, "m");
      next = pattern.test(next) ? next.replace(pattern, line) : `${next}${next && !next.endsWith("\n") ? "\n" : ""}${line}\n`;
    }
    fs.writeFileSync(envFile, next, { mode: 0o600 });
    console.log(`Created token "${TOKEN_NAME}" and wrote it to .env.local`);
  }
}
