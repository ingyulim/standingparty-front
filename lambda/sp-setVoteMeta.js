const { DynamoDBClient, PutItemCommand, UpdateItemCommand, QueryCommand, DeleteItemCommand } = require("@aws-sdk/client-dynamodb");

const dbClient = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { roomId, expiresAt } = body;

    if (!roomId || !expiresAt) {
      return { statusCode: 400, body: JSON.stringify({ message: "roomId and expiresAt are required" }) };
    }

    // 1. Set METADATA (다른 메타데이터들과 통일) - UpdateItem으로 기존 필드 보존
    const updateCommand = new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: { S: `ROOM#${roomId}` },
        SK: { S: "METADATA" }
      },
      UpdateExpression: "SET voteActive = :voteActive, expiresAt = :expiresAt",
      ExpressionAttributeValues: {
        ":voteActive": { BOOL: true },
        ":expiresAt": { S: expiresAt }
      }
    });
    await dbClient.send(updateCommand);

    // 2. Delete all VOTE#{from}#{to} and LIAR#{phone}
    const queryCommand = new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk",
      ExpressionAttributeValues: {
        ":pk": { S: `ROOM#${roomId}` }
      }
    });
    const result = await dbClient.send(queryCommand);

    const deletePromises = result.Items.filter(item =>
      item.SK.S.startsWith("VOTE#") || item.SK.S.startsWith("LIAR#")
    ).map(item => {
      const delCmd = new DeleteItemCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: { S: item.PK.S },
          SK: { S: item.SK.S }
        }
      });
      return dbClient.send(delCmd);
    });

    await Promise.all(deletePromises);

    return {
      statusCode: 200,
      body: JSON.stringify({ message: "Vote meta set and previous votes cleared" })
    };

  } catch (err) {
    console.error(err);
    return {
      statusCode: 500,
      body: JSON.stringify({ message: "Failed to set vote meta", error: err.message })
    };
  }
};
