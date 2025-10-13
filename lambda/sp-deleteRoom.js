// ✅ Lambda: sp-deleteRoom.js (참여자 S3 프로필 이미지 삭제 포함)
const {
  DynamoDBClient,
  QueryCommand,
  BatchWriteItemCommand,
} = require("@aws-sdk/client-dynamodb");
const {
  S3Client,
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");
const { unmarshall } = require("@aws-sdk/util-dynamodb");

const dbClient = new DynamoDBClient({ region: "ap-northeast-2" });
const s3Client = new S3Client({ region: "ap-northeast-2" });

const TABLE_NAME = process.env.TABLE_NAME || "StandingParty";
const UPLOAD_BUCKET = process.env.UPLOAD_BUCKET || "standingparty-uploads";

exports.handler = async (event) => {
  console.log("[sp-deleteRoom] 시작");
  
  try {
    const roomId = event.pathParameters?.roomId;
    console.log("방 삭제 요청:", roomId);
    
    if (!roomId) {
      return { 
        statusCode: 400, 
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "roomId required" }) 
      };
    }

    const pk = `ROOM#${roomId}`;

    // 1. 방 안의 모든 항목 조회
    console.log("방 데이터 조회 중...");
    const queryRes = await dbClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk",
        ExpressionAttributeValues: {
          ":pk": { S: pk },
        },
      })
    );

    console.log("조회된 항목 수:", queryRes.Items?.length || 0);

    if (!queryRes.Items || queryRes.Items.length === 0) {
      return { 
        statusCode: 404, 
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "Room not found" }) 
      };
    }

    // 2. S3 이미지 삭제 (프로필, 미션, 빙고 사진)
    console.log("S3 이미지 삭제 시작...");
    let deletedCount = 0;
    let submitCount = 0;
    let bingoCount = 0;
    
    for (const item of queryRes.Items) {
      const sk = item.SK.S || "";
      const data = unmarshall(item);
      let imageUrl = null;
      let imageType = null;

      // 프로필 이미지
      if (sk.startsWith("USER#") && data.profileImageUrl) {
        imageUrl = data.profileImageUrl;
        imageType = "프로필";
      }
      // 미션 제출 사진
      else if (sk.startsWith("SUBMIT#")) {
        submitCount++;
        console.log(`SUBMIT 항목 발견 (${submitCount}): SK=${sk}`);
        console.log(`SUBMIT 데이터:`, JSON.stringify(data, null, 2));
        
        if (data.imageUrl) {
          imageUrl = data.imageUrl;
          imageType = "미션";
          console.log(`미션 이미지 발견: ${imageUrl}`);
        } else {
          console.log(`SUBMIT 항목에 imageUrl 없음: SK=${sk}`);
        }
      }
      // 빙고 제출 사진
      else if (sk.startsWith("BINGO#")) {
        bingoCount++;
        if (data.photoUrl) {
          imageUrl = data.photoUrl;
          imageType = "빙고";
        }
        console.log(`BINGO 항목 발견 (${bingoCount}): SK=${sk}, photoUrl=${data.photoUrl || '없음'}`);
      }

      if (imageUrl) {
        try {
          console.log(`[디버깅] 원본 URL - ${imageType}: ${imageUrl}`);
          
          const url = new URL(imageUrl);
          let key = url.pathname.startsWith("/") ? url.pathname.slice(1) : url.pathname;
          console.log(`[디버깅] pathname 추출: ${key}`);
          
          // URL 디코딩 시도
          const originalKey = key;
          try {
            key = decodeURIComponent(key);
            console.log(`[디버깅] URL 디코딩 후: ${key}`);
          } catch (decodeErr) {
            console.warn(`[디버깅] URL 디코딩 실패, 원본 사용: ${originalKey}`);
            key = originalKey;
          }
          
          console.log(`S3 삭제 시도 - ${imageType}, Bucket: ${UPLOAD_BUCKET}, Key: ${key}`);

          await s3Client.send(
            new DeleteObjectCommand({
              Bucket: UPLOAD_BUCKET,
              Key: key,
            })
          );
          deletedCount++;
          console.log(`✅ S3 ${imageType} 이미지 삭제 완료 (${deletedCount})`);
        } catch (err) {
          console.error(`❌ S3 ${imageType} 이미지 삭제 실패 (${sk}):`, err.message);
          console.error("에러 코드:", err.Code);
          console.error("에러 상세:", JSON.stringify(err, null, 2));
          console.error("삭제 시도한 URL:", imageUrl);
        }
      }
    }
    
    console.log(`S3 삭제 완료 - 프로필+미션+빙고: ${deletedCount}개, SUBMIT 항목: ${submitCount}개, BINGO 항목: ${bingoCount}개`);

    // 3. DynamoDB 일괄 삭제 (25개 단위)
    const chunks = [];
    for (let i = 0; i < queryRes.Items.length; i += 25) {
      chunks.push(queryRes.Items.slice(i, i + 25));
    }

    for (const chunk of chunks) {
      const deleteRequests = chunk.map((item) => ({
        DeleteRequest: {
          Key: {
            PK: item.PK,
            SK: item.SK,
          },
        },
      }));

      await dbClient.send(
        new BatchWriteItemCommand({
          RequestItems: {
            [TABLE_NAME]: deleteRequests,
          },
        })
      );
    }

    return {
      statusCode: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "Room deleted", roomId }),
    };
  } catch (err) {
    console.error("❌ Error deleting room", err);
    console.error("에러 상세:", JSON.stringify(err, null, 2));
    return {
      statusCode: 500,
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "Internal Server Error", error: err.message }),
    };
  }
};
