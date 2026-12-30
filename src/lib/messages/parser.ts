import { isTutorial } from "@/lib/tutorial";
/**
 * `chrome.runtime` 等で受け取った生のメッセージをパースし、型付き `RequestMessage` に正規化する。
 *
 * 検証失敗時は `ValidationResult` の `errors` を返す。フィールド名は `message.payload.*` 形式に正規化し、
 * Background が `VALIDATION_ERROR` の `details` としてそのまま渡しやすくする。
 */
import {
  type ValidationResult,
  validateBulkUpsertPayload,
  validateConfigDeletePayload,
  validateExportPayload,
  validateImportPayload,
  validateRecordCountByServicePayload,
  validateSearchQuery,
  validateServiceConfig,
} from "@/lib/types";
import type { RequestMessage } from "./contracts";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const messageError = (field: string, message: string): ValidationResult<RequestMessage> => ({
  ok: false,
  errors: [{ field, message }],
});

/** ペイロードの検証結果をメッセージに変換し、エラーには入力の位置を付ける。 */
const withPayload = <T>(
  result: ValidationResult<T>,
  build: (payload: T) => RequestMessage,
): ValidationResult<RequestMessage> => {
  if (result.ok) return { ok: true, data: build(result.data) };
  return {
    ok: false,
    errors: result.errors.map((error) => ({
      ...error,
      field: `message.payload.${error.field}`,
    })),
  };
};

/**
 * 未知の `type` はここで弾き、既知の型は種別ごとのバリデータに委譲する。
 *
 * @param input - `sendMessage` で渡されたオブジェクト（想定外プロパティがあっても無視）
 */
export const parseRequestMessage = (input: unknown): ValidationResult<RequestMessage> => {
  if (!isRecord(input)) {
    return messageError("message", "must be an object");
  }

  if (typeof input.type !== "string") {
    return messageError("message.type", "must be a string");
  }

  switch (input.type) {
    case "configs/prepareTutorial":
      return isTutorial(input.payload)
        ? { ok: true, data: { type: "configs/prepareTutorial", payload: input.payload } }
        : messageError("message.payload", "体験例を選んでください。");
    case "configs/list":
      return { ok: true, data: { type: "configs/list" } };
    case "configs/save":
      return withPayload(validateServiceConfig(input.payload), (payload) => ({
        type: "configs/save",
        payload,
      }));
    case "configs/delete":
      return withPayload(validateConfigDeletePayload(input.payload), (payload) => ({
        type: "configs/delete",
        payload,
      }));
    case "records/bulkUpsert":
      return withPayload(validateBulkUpsertPayload(input.payload), (payload) => ({
        type: "records/bulkUpsert",
        payload,
      }));
    case "records/search":
      return withPayload(validateSearchQuery(input.payload), (payload) => ({
        type: "records/search",
        payload,
      }));
    case "records/countByServiceId":
      return withPayload(validateRecordCountByServicePayload(input.payload), (payload) => ({
        type: "records/countByServiceId",
        payload,
      }));
    case "records/countsByService":
      return { ok: true, data: { type: "records/countsByService" } };
    case "data/export":
      return withPayload(validateExportPayload(input.payload), (payload) => ({
        type: "data/export",
        payload,
      }));
    case "data/import":
      return withPayload(validateImportPayload(input.payload), (payload) => ({
        type: "data/import",
        payload,
      }));
    default:
      return messageError("message.type", `unsupported type: ${input.type}`);
  }
};
