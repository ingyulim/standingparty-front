const { DynamoDBClient, QueryCommand, DeleteItemCommand, PutItemCommand, UpdateItemCommand } = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME;

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body || "{}");
    const roomId = body.roomId;

    if (!roomId) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId is required" }),
      };
    }

    const PK = `ROOM#${roomId}`;

    // 1. 기존 VOTE# 레코드 조회
    const voteRes = await client.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: {
        ":pk": { S: PK },
        ":prefix": { S: "VOTE#" }
      }
    }));

    // 2. 삭제
    const deletePromises = (voteRes.Items || []).map(item => {
      return client.send(new DeleteItemCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: { S: item.PK.S },
          SK: { S: item.SK.S }
        }
      }));
    });

    await Promise.all(deletePromises);

    // 3. METADATA 업데이트 (voteActive: false) - UpdateItem으로 기존 필드 보존
    await client.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: PK },
        SK: { S: "METADATA" }
      },
      UpdateExpression: "SET voteActive = :voteActive, updatedAt = :updatedAt",
      ExpressionAttributeValues: {
        ":voteActive": { BOOL: false },
        ":updatedAt": { S: new Date().toISOString() }
      }
    }));

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "Vote round reset successfully", deleted: deletePromises.length }),
    };

  } catch (err) {
    console.error("Error in resetVoteRound:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
