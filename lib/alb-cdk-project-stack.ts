import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as autoscaling from 'aws-cdk-lib/aws-autoscaling';

export class AlbCdkProjectStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Create VPC with public and private subnets (default 3 AZs)
    const vpc = new ec2.Vpc(this, 'MyVpc', {
      maxAzs: 3,
      natGateways: 1,
    });

    // Create an internet-facing Application Load Balancer in public subnets
    const alb = new elbv2.ApplicationLoadBalancer(this, 'MyALB', {
      vpc,
      internetFacing: true,
      loadBalancerName: 'MyApplicationLB',
    });

    // Add listener on port 80
    const listener = alb.addListener('ListenerHTTP', {
      port: 80,
      open: true,  // Opens security group to allow inbound traffic from internet
    });

    // User data script to install and run HTTP server
    const userData = ec2.UserData.forLinux();
    userData.addCommands(
      'yum install -y httpd',
      'systemctl enable httpd',
      'systemctl start httpd',
      'echo "<h1>Welcome to ALB Demo from $(hostname -f)</h1>" > /var/www/html/index.html'
    );

    // Auto Scaling Group - EC2 instances running Amazon Linux 2
    const asg = new autoscaling.AutoScalingGroup(this, 'MyASG', {
      vpc,
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T3, ec2.InstanceSize.MICRO),
      machineImage: new ec2.AmazonLinuxImage(),
      minCapacity: 2,
      maxCapacity: 4,
      userData,
    });

    // Attach ASG as targets for ALB listener on port 80 with health check
    listener.addTargets('TargetGroup', {
      port: 80,
      targets: [asg],
      healthCheck: {
        path: '/',
        interval: cdk.Duration.seconds(30),
      },
    });

    // Output the ALB DNS name after deployment
    new cdk.CfnOutput(this, 'ALBDNSName', {
      value: alb.loadBalancerDnsName,
    });
  }
}