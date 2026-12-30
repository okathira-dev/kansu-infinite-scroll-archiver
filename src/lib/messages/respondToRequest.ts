import { createErrorResponse, type ResponseMessage } from "./contracts";

/** 返答後のバッジ更新などが失敗しても、呼び出し元には元の結果を一度だけ返す。 */
export const respondToRequest = async (
  pending: Promise<ResponseMessage>,
  sendResponse: (response: ResponseMessage) => void,
  afterResponse: (response: Extract<ResponseMessage, { ok: true }>) => Promise<void>,
): Promise<void> => {
  let response: ResponseMessage;
  try {
    response = await pending;
  } catch (error) {
    sendResponse(
      createErrorResponse("INTERNAL_ERROR", "unexpected runtime error", {
        reason: error instanceof Error ? error.message : "unknown",
      }),
    );
    return;
  }
  sendResponse(response);
  if (!response.ok) return;
  try {
    await afterResponse(response);
  } catch (error) {
    console.warn("Kansu: 応答後の表示更新に失敗しました", error);
  }
};
