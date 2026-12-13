import { requireMember } from "@/server/auth/session";
import { ApiError, handle, ok } from "@/server/http";
import { replaceDocumentFile } from "@/server/services/documents";

/** multipart/form-data: file — thay tệp gốc bằng phiên bản mới, link chia sẻ giữ nguyên */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/documents/[id]/versions">) => {
  const me = await requireMember();
  const { id } = await ctx.params;
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) throw new ApiError("bad_request");
  return ok(await replaceDocumentFile(me, id, file));
});
