const { DynamoDBClient, QueryCommand, DeleteItemCommand } = require("@aws-sdk/client-dynamodb");
const { S3Client, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const { unmarshall } = require("@aws-sdk/util-dynamodb");

const REGION = "ap-northeast-2";
const dbClient = new DynamoDBClient({ region: REGION });
const s3Client = new S3Client({ region: REGION });

const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";
const BUCKET_NAME = "standingparty-uploads";

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { roomId, bulkDelete, row, col, phone, photoUrl } = body;

    if (!roomId) {
      return response(400, { message: "roomId는 필수입니다." });
    }

    // ✅ 일괄 삭제
    if (bulkDelete) {
      console.log(`🚨 전체 삭제 요청 - roomId: ${roomId}`);

      const query = new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: {
          ":pk": { S: `ROOM#${roomId}` },
          ":prefix": { S: "SUBMIT#" }
        }
      });

      const result = await dbClient.send(query);
      const items = result.Items || [];

      for (const item of items) {
        const parsed = unmarshall(item);
        const sk = parsed.SK;
        const skParts = sk.split("#");

        if (skParts.length >= 4) {
          const [, row, col, phone] = skParts;

          // DynamoDB 삭제
          await dbClient.send(new DeleteItemCommand({
            TableName: TABLE_NAME,
            Key: {
              PK: { S: `ROOM#${roomId}` },
              SK: { S: sk }
            }
          }));
          console.log(`✅ DynamoDB 삭제: ${sk}`);

          // S3 이미지 삭제
          if (parsed.photoUrl) {
            const s3Key = getS3KeyFromUrl(parsed.photoUrl);
            await s3Client.send(new DeleteObjectCommand({
              Bucket: BUCKET_NAME,
              Key: s3Key
            }));
            console.log(`🧹 S3 삭제: ${s3Key}`);
          }
        }
      }

      return response(200, { message: "전체 제출 내역 삭제 완료" });

    } else {
      // ✅ 개별 삭제
      if (row === undefined || col === undefined || !phone) {
        return response(400, { message: "row, col, phone 모두 필요합니다." });
      }

      const sk = `SUBMIT#${row}#${col}#${phone}`;

      await dbClient.send(new DeleteItemCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: { S: `ROOM#${roomId}` },
          SK: { S: sk }
        }
      }));
      console.log(`✅ 개별 DynamoDB 삭제: ${sk}`);

      if (photoUrl) {
        const s3Key = getS3KeyFromUrl(photoUrl);
        await s3Client.send(new DeleteObjectCommand({
          Bucket: BUCKET_NAME,
          Key: s3Key
        }));
        console.log(`🧹 개별 S3 삭제: ${s3Key}`);
      }

      return response(200, { message: "제출 항목 삭제 완료" });
    }

  } catch (err) {
    console.error("❌ 삭제 실패:", err);
    return response(500, { message: "삭제 중 오류 발생", error: err.message });
  }
};

// 🔧 응답 유틸
function response(statusCode, body) {
  return {
    statusCode,
    headers: { "Access-Control-Allow-Origin": "*" },
    body: JSON.stringify(body)
  };
}

// 🔧 S3 URL에서 Key 추출
function getS3KeyFromUrl(url) {
  const urlObj = new URL(url);
  return decodeURIComponent(urlObj.pathname.slice(1));
}
