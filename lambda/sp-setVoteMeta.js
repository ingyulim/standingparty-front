const { DynamoDBClient, PutItemCommand, QueryCommand, DeleteItemCommand } = require("@aws-sdk/client-dynamodb");

const dbClient = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { roomId, expiresAt } = body;

    if (!roomId || !expiresAt) {
      return { statusCode: 400, body: JSON.stringify({ message: "roomId and expiresAt are required" }) };
    }

    // 1. Set VOTE_META
    const putCommand = new PutItemCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: { S: `ROOM#${roomId}` },
        SK: { S: "VOTE_META" },
        voteActive: { BOOL: true },
        expiresAt: { S: expiresAt }
      }
    });
    await dbClient.send(putCommand);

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
