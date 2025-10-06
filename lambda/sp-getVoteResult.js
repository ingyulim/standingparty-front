const { DynamoDBClient, QueryCommand } = require("@aws-sdk/client-dynamodb");

const client = new DynamoDBClient({ region: "ap-northeast-2" });
const TABLE_NAME = process.env.TABLE_NAME;

exports.handler = async (event) => {
  try {
    const roomId = event.queryStringParameters?.roomId;
    const phone = event.queryStringParameters?.phone;

    if (!roomId || !phone) {
      return {
        statusCode: 400,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ error: "roomId and phone are required" }),
      };
    }

    const pk = `ROOM#${roomId}`;

    const voteRes = await client.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      FilterExpression: "toPhone = :myPhone",
      ExpressionAttributeValues: {
        ":pk": { S: pk },
        ":prefix": { S: "VOTE#" },
        ":myPhone": { S: phone },
      },
    }));

    const heartCount = voteRes.Items?.length || 0;
    const totalPoints = heartCount * 10;

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ heartCount, totalPoints }),
    };
  } catch (err) {
    console.error("Error in getVoteResult:", err);
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: err.message }),
    };
  }
};