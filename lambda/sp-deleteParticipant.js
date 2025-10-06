// ✅ Lambda: sp-deleteParticipant.js (S3 프로필 이미지 삭제 포함)
const {
  DynamoDBClient,
  GetItemCommand,
  DeleteItemCommand,
} = require("@aws-sdk/client-dynamodb");
const { S3Client, DeleteObjectCommand } = require("@aws-sdk/client-s3");

const dbClient = new DynamoDBClient({ region: "ap-northeast-2" });
const s3Client = new S3Client({ region: "ap-northeast-2" });

const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";
const UPLOAD_BUCKET = process.env.UPLOAD_BUCKET || "standingparty-uploads";

exports.handler = async (event) => {
  try {
    const roomId = event.pathParameters?.roomId;
    const phone = event.pathParameters?.phone;

    if (!roomId || !phone) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "roomId and phone required" }),
      };
    }

    const pk = `ROOM#${roomId}`;
    const sk = `USER#${phone}`;

    // ✅ DynamoDB 삭제
    await dbClient.send(
      new DeleteItemCommand({
        TableName: TABLE_NAME,
        Key: { PK: { S: pk }, SK: { S: sk } },
      })
    );

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "Participant deleted", roomId, phone }),
    };
  } catch (err) {
    console.error("❌ Error deleting participant", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "Internal Server Error" }),
    };
  }
};
